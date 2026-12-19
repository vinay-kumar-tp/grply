import { test, before } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const db = new PGlite({ extensions: { pg_trgm } })
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const q = async (sql, params = []) => (await db.query(sql, params)).rows
let sequence = 0
let queue = Promise.resolve()

async function as(userId, fn) {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [
    JSON.stringify({ sub: userId, role: 'authenticated' }),
  ])
  await db.exec('set role authenticated')
  try {
    return await fn()
  } finally {
    await db.exec('reset role')
    await db.query(`select set_config('request.jwt.claims', '', false)`)
  }
}

async function trusted(fn) {
  await db.exec('set role postgres')
  try {
    return await fn()
  } finally {
    await db.exec('reset role')
  }
}

const code = async (promise) => {
  try {
    await promise
  } catch (error) {
    return error.code ?? error.message
  }
  return null
}

function t(name, run) {
  test(name, () => {
    const result = queue.then(run)
    queue = result.catch(() => {})
    return result
  })
}

async function mkUser(n, { guest = false, sample = false } = {}) {
  const userId = id(n)
  await trusted(async () => {
    await q(
      `insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data, is_anonymous)
       values ($1, $2, $3, $4, $5)`,
      [
        userId,
        `${n}@example.test`,
        sample ? { sample: true } : {},
        { full_name: `User ${n}`, ...(sample ? { sample: true } : {}) },
        guest,
      ],
    )
  })
  return userId
}

async function fixture() {
  const n = ++sequence * 10 + 500000
  const admin = await mkUser(n)
  const member = await mkUser(n + 1)
  const other = await mkUser(n + 2)
  const community = await as(admin, async () =>
    (await q(`select public.create_community('Test Society ${n}', 'Residents', 'residential', 'Indiranagar', 'Bengaluru') as c`))[0].c,
  )
  const row = (await trusted(() => q(`select invite_code from public.communities where id = $1`, [community])))[0]
  return { admin, member, other, community, inviteCode: row.invite_code }
}

const requestJoin = (user, inviteCode, phone = '98765 43210', note = 'Flat 4B') =>
  as(user, async () => (await q(`select public.request_to_join($1, $2, $3) as r`, [inviteCode, phone, note]))[0].r)

const listRequests = (user, community) =>
  as(user, () => q(`select * from public.list_join_requests($1)`, [community]))

const importRows = (user, community, rows, attest = true) =>
  as(user, async () => (await q(`select * from public.import_community_roster($1, $2::jsonb, $3)`, [community, JSON.stringify(rows), attest]))[0])

before(async () => {
  await db.exec(await readFile(path.join(root, 'tests/db/supabase-shim.sql'), 'utf8'))
  const dir = path.join(root, 'supabase/migrations')
  for (const file of (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort()) {
    await db.exec(await readFile(path.join(dir, file), 'utf8'))
  }
})

t('creator becomes admin of a new approval-based community', async () => {
  const f = await fixture()
  const [m] = await trusted(() => q(`select role from public.memberships where community_id = $1 and user_id = $2`, [f.community, f.admin]))
  assert.equal(m.role, 'admin')
  const [c] = await trusted(() => q(`select join_approval from public.communities where id = $1`, [f.community]))
  assert.equal(c.join_approval, true)
})

t('guests cannot create communities and creators are capped at three', async () => {
  const guest = await mkUser(590000, { guest: true })
  const guestError = await code(as(guest, () => q(`select public.create_community('X Society', '', 'residential', 'A', 'B')`)))
  assert.equal(guestError, 'GRP03')
  const user = await mkUser(590001)
  for (let i = 0; i < 3; i++) {
    await as(user, () => q(`select public.create_community('Cap ${i}', '', 'residential', 'A', 'B')`))
  }
  const capError = await code(as(user, () => q(`select public.create_community('Cap 4', '', 'residential', 'A', 'B')`)))
  assert.equal(capError, 'GRP09')
})

t('private guest community creation is opt-in and isolates each guest', async () => {
  const guest = await mkUser(590010, { guest: true })
  const otherGuest = await mkUser(590011, { guest: true })
  const signedIn = await mkUser(590012)
  const create = (user) => as(user, () => q(
    `select public.create_guest_demo_community('Private Society', 'Demo', 'residential', 'HSR', 'Bengaluru') as id`,
  ))
  assert.equal(await code(create(guest)), '42501')
  await trusted(() => q(`update private.demo_settings set guest_community_creation = true`))
  try {
    assert.equal(await code(create(signedIn)), '42501')
    const [{ id: community }] = await create(guest)
    const [{ invite_code: inviteCode, is_sample: sample, join_approval: approval }] =
      await trusted(() => q(`select invite_code, is_sample, join_approval from public.communities where id = $1`, [community]))
    assert.equal(sample, true)
    assert.equal(approval, true)
    assert.equal((await as(guest, () => q(`select id from public.communities where id = $1`, [community]))).length, 1)
    assert.equal((await as(otherGuest, () => q(`select id from public.communities where id = $1`, [community]))).length, 0)
    assert.equal((await as(signedIn, () => q(`select id from public.communities where id = $1`, [community]))).length, 0)
    assert.equal((await as(otherGuest, () => q(`select * from public.preview_community($1)`, [inviteCode]))).length, 0)
    assert.equal(await code(as(otherGuest, () => q(`select public.join_community($1)`, [inviteCode]))), 'GRP01')
    assert.equal(await code(as(guest, () => q(
      `update public.communities set discovery_policy = 'opted_in' where id = $1`, [community],
    ))), '42501')
    const [{ id: destination }] = await trusted(() => q(
      `insert into public.communities (slug, name, is_sample, discovery_policy) values ('private-demo-destination', 'Sample destination', true, 'opted_in') returning id`,
    ))
    assert.equal(await code(as(guest, () => q(
      `select public.submit_community_discovery_request($1, $2, 'Find tutor', 'tutors', 'Looking for a maths tutor', null)`,
      [community, destination],
    ))), '42501')
    const [{ id: request }] = await as(guest, () => q(
      `insert into public.requests (community_id, author_id, title, category_slug) values ($1, $2, 'Need a tutor', 'tutors') returning id`,
      [community, guest],
    ))
    assert.equal((await as(otherGuest, () => q(`select * from public.preview_request($1)`, [request]))).length, 0)
    const [{ id: otherCommunity }] = await create(otherGuest)
    assert.equal(await code(as(signedIn, () => q(`select public.delete_guest_demo_communities()`))), '42501')
    assert.equal((await as(guest, () => q(`select public.delete_guest_demo_communities() as count`)))[0].count, 1)
    assert.equal((await trusted(() => q(`select id from public.communities where id = $1`, [community]))).length, 0)
    assert.equal((await trusted(() => q(`select id from public.requests where id = $1`, [request]))).length, 0)
    assert.equal((await trusted(() => q(`select id from public.communities where id = $1`, [otherCommunity]))).length, 1)
  } finally {
    await trusted(() => q(`update private.demo_settings set guest_community_creation = false`))
  }
})

t('direct join is blocked for approval communities', async () => {
  const f = await fixture()
  const error = await code(as(f.member, () => q(`select public.join_community($1)`, [f.inviteCode])))
  assert.equal(error, 'GRP05')
  const mode = await as(f.member, async () => (await q(`select public.invite_join_mode($1) as m`, [f.inviteCode]))[0].m)
  assert.equal(mode, 'approval')
})

t('request is matched to roster, approved by admin and creates membership', async () => {
  const f = await fixture()
  const result = await importRows(f.admin, f.community, [
    { name: 'Asha Rao', phone: '9876543210' },
    { name: 'Dup', phone: '+91 98765 43210' },
    { name: 'Bad', phone: '12345' },
    { name: 'Ravi', phone: '09123456789' },
  ])
  assert.deepEqual(
    [result.inserted_count, result.invalid_count, result.duplicate_count],
    [2, 1, 1],
  )
  await requestJoin(f.member, f.inviteCode)
  const [r] = await listRequests(f.admin, f.community)
  assert.equal(r.status, 'pending')
  assert.equal(r.roster_match, true)
  assert.equal(r.roster_name, 'Asha Rao')
  assert.match(r.phone_hint, /3210$/)
  assert.doesNotMatch(r.phone_hint, /98765/)

  await as(f.admin, () => q(`select public.review_join_request($1, 'approve')`, [r.request_id]))
  const [m] = await trusted(() => q(`select role from public.memberships where community_id = $1 and user_id = $2`, [f.community, f.member]))
  assert.equal(m.role, 'member')
  const again = await code(as(f.admin, () => q(`select public.review_join_request($1, 'approve')`, [r.request_id])))
  assert.equal(again, 'GRP11')
})

t('a number not on the list shows no match and reject adds no membership, with cooldown', async () => {
  const f = await fixture()
  await importRows(f.admin, f.community, [{ name: 'Asha', phone: '9876543210' }])
  await requestJoin(f.member, f.inviteCode, '9000000001')
  const [r] = await listRequests(f.admin, f.community)
  assert.equal(r.roster_match, false)
  await as(f.admin, () => q(`select public.review_join_request($1, 'reject')`, [r.request_id]))
  const rows = await trusted(() => q(`select 1 from public.memberships where community_id = $1 and user_id = $2`, [f.community, f.member]))
  assert.equal(rows.length, 0)
  assert.equal(await code(requestJoin(f.member, f.inviteCode, '9000000001')), 'GRP08')
})

t('roster uploaded after the request still matches it', async () => {
  const f = await fixture()
  await requestJoin(f.member, f.inviteCode, '9000000002')
  await importRows(f.admin, f.community, [{ name: 'Late Add', phone: '9000000002' }])
  const [r] = await listRequests(f.admin, f.community)
  assert.equal(r.roster_match, true)
})

t('invalid phone, repeat request, claimed numbers and existing members are handled', async () => {
  const f = await fixture()
  assert.equal(await code(requestJoin(f.member, f.inviteCode, '123')), 'GRP06')
  const first = await requestJoin(f.member, f.inviteCode, '9000000003')
  const second = await requestJoin(f.member, f.inviteCode, '9000000003')
  assert.equal(first, second)
  assert.equal(await code(requestJoin(f.admin, f.inviteCode, '9000000004')), 'GRP07')

  await importRows(f.admin, f.community, [{ name: 'Owner', phone: '9000000005' }])
  const [r1] = await listRequests(f.admin, f.community)
  await as(f.admin, () => q(`select public.review_join_request($1, 'approve')`, [r1.request_id]))
  await requestJoin(f.other, f.inviteCode, '9000000003')
  const pending = (await listRequests(f.admin, f.community)).find((r) => r.status === 'pending')
  assert.equal(pending.roster_already_claimed, false)
})

t('roster and requests are admin-only and unreachable by direct table access', async () => {
  const f = await fixture()
  await importRows(f.admin, f.community, [{ name: 'Asha', phone: '9876543210' }])
  await requestJoin(f.member, f.inviteCode)
  assert.equal(await code(importRows(f.member, f.community, [{ name: 'A', phone: '9876543211' }])), '42501')
  assert.equal((await listRequests(f.other, f.community)).length, 0)
  assert.equal(await code(as(f.other, () => q(`select * from private.community_roster`))), '42501')
  assert.equal(await code(as(f.other, () => q(`select * from public.community_join_requests`))), '42501')
  const [pending] = await listRequests(f.admin, f.community)
  assert.equal(await code(as(f.other, () => q(`select public.review_join_request($1, 'approve')`, [pending.request_id]))), '42501')
  assert.equal((await as(f.member, () => q(`select * from public.list_community_roster($1)`, [f.community]))).length, 0)
})

t('import needs attestation and is refused for sample communities', async () => {
  const f = await fixture()
  assert.equal(await code(importRows(f.admin, f.community, [{ name: 'A', phone: '9876543210' }], false)), 'GRP13')
  await trusted(() => q(`update public.communities set is_sample = true where id = $1`, [f.community]))
  assert.equal(await code(importRows(f.admin, f.community, [{ name: 'A', phone: '9876543210' }])), 'GRP12')
})

t('removed members cannot request or be approved back in', async () => {
  const f = await fixture()
  await requestJoin(f.member, f.inviteCode, '9000000006')
  const [r] = await listRequests(f.admin, f.community)
  await trusted(() => q(`insert into private.community_removals (community_id, user_id) values ($1, $2)`, [f.community, f.member]))
  assert.equal(await code(as(f.admin, () => q(`select public.review_join_request($1, 'approve')`, [r.request_id]))), 'GRP04')
  assert.equal(await code(requestJoin(f.member, f.inviteCode, '9000000006')), 'GRP04')
})

t('roster entries can be removed and cleared by the admin only', async () => {
  const f = await fixture()
  await importRows(f.admin, f.community, [{ name: 'A', phone: '9876543210' }, { name: 'B', phone: '9876543211' }])
  const entries = await as(f.admin, () => q(`select * from public.list_community_roster($1)`, [f.community]))
  assert.equal(entries.length, 2)
  await as(f.admin, () => q(`select public.remove_roster_entry($1)`, [entries[0].entry_id]))
  assert.equal(await code(as(f.member, () => q(`select public.clear_community_roster($1)`, [f.community]))), '42501')
  await as(f.admin, () => q(`select public.clear_community_roster($1)`, [f.community]))
  const left = await as(f.admin, () => q(`select * from public.list_community_roster($1)`, [f.community]))
  assert.equal(left.length, 0)
})
