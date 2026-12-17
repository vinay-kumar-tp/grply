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
let testQueue = Promise.resolve()

async function as(userId, fn) {
  const claims = JSON.stringify({ sub: userId, role: 'authenticated' })
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [claims])
  await db.exec('set role authenticated')
  try {
    return await fn()
  } finally {
    await db.exec('reset role')
    await db.query(`select set_config('request.jwt.claims', '', false)`)
  }
}

async function asTrusted(userId, fn) {
  const claims = userId ? JSON.stringify({ sub: userId, role: 'authenticated' }) : ''
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [claims])
  await db.exec('set role postgres')
  try {
    return await fn()
  } finally {
    await db.exec('reset role')
    await db.query(`select set_config('request.jwt.claims', '', false)`)
  }
}

function serialTest(name, run) {
  test(name, () => {
    const result = testQueue.then(run)
    testQueue = result.catch(() => {})
    return result
  })
}

async function setup({ withMatch = true, sample = true } = {}) {
  const n = ++sequence
  const users = {
    requester: id(970000 + n * 10),
    admin: id(970001 + n * 10),
    candidate: id(970002 + n * 10),
    otherRequester: id(970003 + n * 10),
  }
  const communities = {
    source: id(980000 + n * 10),
    destination: id(980001 + n * 10),
  }

  await asTrusted(null, async () => {
    for (const [name, userId] of Object.entries(users)) {
      await q(
        `insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data, is_anonymous)
         values ($1, $2, $3, $4, false)`,
        [
          userId,
          `${n}-${name}@example.test`,
          sample ? { sample: true } : {},
          sample ? { full_name: name, sample: true } : { full_name: name },
        ],
      )
      await q(
        `update public.profiles
            set discoverable = true, headline = 'Chartered accountant', locality = 'Koramangala'
          where id = $1`,
        [userId],
      )
    }

    await q(
      `insert into public.communities (id, slug, name, invite_code, locality, city, discovery_policy, is_sample)
       values ($1, $2, $3, $4, 'Koramangala', 'Bengaluru', 'opted_in', $9),
              ($5, $6, $7, $8, 'Koramangala', 'Bengaluru', 'opted_in', $9)`,
      [
        communities.source, `phase-f-${n}-source`, `Phase F source ${n}`, `PF${n}SRC`,
        communities.destination, `phase-f-${n}-destination`, `Phase F destination ${n}`, `PF${n}DST`,
        sample,
      ],
    )
    await q(
      `insert into public.memberships (community_id, user_id, role, discoverable_externally)
       values ($1, $2, 'member', true), ($1, $3, 'member', true),
              ($4, $5, 'admin', false), ($4, $6, 'member', true)`,
      [communities.source, users.requester, users.otherRequester, communities.destination, users.admin, users.candidate],
    )

    if (withMatch) {
      await q(
        `insert into public.offerings
          (user_id, kind, label, category_slug, note, service_area, visibility, is_active)
         values ($1, 'service', 'Chartered accountant', 'other',
                 'GST bookkeeping for Bengaluru startups', 'Koramangala', 'external', true)`,
        [users.candidate],
      )
    } else {
      await q(
        `insert into public.offerings
          (user_id, kind, label, category_slug, note, visibility, is_active)
         values ($1, 'interest', 'Chartered accountant', 'other',
                 'Interested in Bengaluru startups', 'external', true)`,
        [users.candidate],
      )
    }

    await q(
      `insert into public.profile_contacts (user_id, method, value)
       values ($1, 'whatsapp', '+91 98450 12345')`,
      [users.candidate],
    )
  })
  return { users, communities }
}

async function submitAndUnlock(f) {
  const [submitted] = await as(f.users.requester, () =>
    q(
      `select public.submit_community_discovery_request($1, $2, $3, 'other', $4, null) as request_id`,
      [
        f.communities.source,
        f.communities.destination,
        'Chartered accountant for my startup',
        'I need professional help for a small business requirement.',
      ],
    ),
  )
  const request = submitted.request_id
  await as(f.users.admin, () =>
    q(`select public.review_community_discovery_request($1, 'approve', null)`, [request]),
  )
  await as(f.users.requester, () => q(`select * from public.unlock_community_discovery_request($1)`, [request]))
  const [profile] = await as(f.users.requester, () =>
    q(`select * from public.get_unlocked_discovery_profiles($1)`, [request]),
  )
  assert.ok(profile)
  return { request, profile }
}

async function send(user, candidate, profile, request, note = null) {
  return as(user, async () => {
    const [row] = await q(
      `select * from public.send_connection_request($1, $2, null, $3, null, null, $4)`,
      [candidate, note, profile.offering_id, request],
    )
    return row
  })
}

before(async () => {
  await db.exec(await readFile(path.join(root, 'tests/db/supabase-shim.sql'), 'utf8'))
  const dir = path.join(root, 'supabase/migrations')
  for (const file of (await readdir(dir)).filter((name) => name.endsWith('.sql')).sort()) {
    await db.exec(await readFile(path.join(dir, file), 'utf8'))
  }
})

serialTest('unlocked result can create a scoped connection request with a personal note', async () => {
  const f = await setup()
  const { request, profile } = await submitAndUnlock(f)
  const result = await send(
    f.users.requester,
    profile.candidate_id,
    profile,
    request,
    'Hi, I run a small Bengaluru startup and need help with GST filings.',
  )
  assert.equal(result.outcome, 'sent')

  const [row] = await asTrusted(null, () =>
    q(
      `select from_user, to_user, scope, context_community_id, context_discovery_request_id,
              context_offering_id, note
         from public.connection_requests where id = $1`,
      [result.request_id],
    ),
  )
  assert.deepEqual(row, {
    from_user: f.users.requester,
    to_user: f.users.candidate,
    scope: 'cross_community',
    context_community_id: null,
    context_discovery_request_id: request,
    context_offering_id: profile.offering_id,
    note: 'Hi, I run a small Bengaluru startup and need help with GST filings.',
  })
})

serialTest('request ownership, exact match, active grant, entitlement and consent are rechecked', async () => {
  const f = await setup()
  const { request, profile } = await submitAndUnlock(f)

  await assert.rejects(send(f.users.otherRequester, profile.candidate_id, profile, request), /not_available/)
  await assert.rejects(
    send(f.users.requester, f.users.otherRequester, profile, request),
    /not_available/,
  )

  await asTrusted(null, () =>
    q(`update public.community_discovery_requests set grant_expires_at = now() - interval '1 second' where id = $1`, [request]),
  )
  await assert.rejects(send(f.users.requester, profile.candidate_id, profile, request), /not_available/)

  const f2 = await setup()
  const unlocked = await submitAndUnlock(f2)
  await asTrusted(null, () =>
    q(`update private.discovery_credit_entitlements set expires_at = now() - interval '1 second' where request_id = $1`, [
      unlocked.request,
    ]),
  )
  await assert.rejects(send(f2.users.requester, unlocked.profile.candidate_id, unlocked.profile, unlocked.request), /not_available/)

  const f3 = await setup()
  const optedOut = await submitAndUnlock(f3)
  await as(f3.users.candidate, () =>
    q(
      `update public.memberships set discoverable_externally = false where community_id = $1 and user_id = $2`,
      [f3.communities.destination, f3.users.candidate],
    ),
  )
  await assert.rejects(send(f3.users.requester, optedOut.profile.candidate_id, optedOut.profile, optedOut.request), /not_available/)
})

serialTest('revocation, blocks and legacy direct cross-community requests cannot bypass approval', async () => {
  const f = await setup()
  const unlocked = await submitAndUnlock(f)
  await as(f.users.admin, () =>
    q(`select public.review_community_discovery_request($1, 'revoke', null)`, [unlocked.request]),
  )
  await assert.rejects(send(f.users.requester, unlocked.profile.candidate_id, unlocked.profile, unlocked.request), /not_available/)

  const f2 = await setup()
  const active = await submitAndUnlock(f2)
  await send(f2.users.requester, active.profile.candidate_id, active.profile, active.request)
  await as(f2.users.candidate, () => q(`select public.block_member($1)`, [f2.users.requester]))
  await assert.rejects(send(f2.users.requester, active.profile.candidate_id, active.profile, active.request), /not_available/)

  const f3 = await setup()
  const legacy = await submitAndUnlock(f3)
  await assert.rejects(
    as(f3.users.requester, () =>
      q(
        `select * from public.send_connection_request($1, null, null, $2, null, null)`,
        [legacy.profile.candidate_id, legacy.profile.offering_id],
      ),
    ),
    /cross_community_approval_required/,
  )
  await assert.rejects(
    send(f3.users.otherRequester, legacy.profile.candidate_id, legacy.profile, legacy.request),
    /not_available/,
  )
})

serialTest('recipient accepts or declines; contact sharing is hidden until acceptance and remains optional', async () => {
  const f = await setup()
  const { request, profile } = await submitAndUnlock(f)
  const sent = await send(f.users.requester, profile.candidate_id, profile, request, 'Could we discuss GST support?')
  assert.equal(sent.outcome, 'sent')

  const before = await as(f.users.requester, () =>
    q(`select * from public.connection_contacts($1)`, [[f.users.candidate]]),
  )
  assert.deepEqual(before, [])
  await assert.rejects(
    as(f.users.requester, () => q(`select public.respond_connection_request($1, true)`, [sent.request_id])),
    /not_found/,
  )
  await as(f.users.candidate, () => q(`select public.respond_connection_request($1, true)`, [sent.request_id]))

  const candidateContact = await as(f.users.requester, () =>
    q(`select method, value from public.connection_contacts($1)`, [[f.users.candidate]]),
  )
  assert.deepEqual(candidateContact, [])
  const requesterContact = await as(f.users.candidate, () =>
    q(`select method, value from public.connection_contacts($1)`, [[f.users.requester]]),
  )
  assert.deepEqual(requesterContact, [])

  await as(f.users.candidate, () =>
    q(`update public.profile_contacts set share_with_connections = true where user_id = $1`, [f.users.candidate]),
  )
  const shared = await as(f.users.requester, () =>
    q(`select method, value from public.connection_contacts($1)`, [[f.users.candidate]]),
  )
  assert.deepEqual(shared, [{ method: 'whatsapp', value: '+91 98450 12345' }])

  await as(f.users.requester, () =>
    q(
      `insert into public.profile_contacts (user_id, method, value, share_with_connections)
       values ($1, 'whatsapp', '+91 98450 99999', true)`,
      [f.users.requester],
    ),
  )
  const reciprocal = await as(f.users.candidate, () =>
    q(`select method, value from public.connection_contacts($1)`, [[f.users.requester]]),
  )
  assert.deepEqual(reciprocal, [{ method: 'whatsapp', value: '+91 98450 99999' }])
})

serialTest('declines retain existing cooldowns and revoking contact sharing hides WhatsApp immediately', async () => {
  const f = await setup()
  const { request, profile } = await submitAndUnlock(f)
  const sent = await send(f.users.requester, profile.candidate_id, profile, request)
  await as(f.users.candidate, () => q(`select public.respond_connection_request($1, false)`, [sent.request_id]))
  await assert.rejects(send(f.users.requester, profile.candidate_id, profile, request), /try_later/)

  const g = await setup()
  const unlocked = await submitAndUnlock(g)
  const connection = await send(g.users.requester, unlocked.profile.candidate_id, unlocked.profile, unlocked.request)
  await as(g.users.candidate, () => q(`select public.respond_connection_request($1, true)`, [connection.request_id]))
  await as(g.users.candidate, () =>
    q(`update public.profile_contacts set share_with_connections = true where user_id = $1`, [g.users.candidate]),
  )
  assert.equal(
    (await as(g.users.requester, () => q(`select * from public.connection_contacts($1)`, [[g.users.candidate]]))).length,
    1,
  )
  await as(g.users.candidate, () =>
    q(`update public.profile_contacts set share_with_connections = false where user_id = $1`, [g.users.candidate]),
  )
  assert.deepEqual(
    await as(g.users.requester, () => q(`select * from public.connection_contacts($1)`, [[g.users.candidate]])),
    [],
  )
})

serialTest('non-matching interests and removed candidates cannot be used to connect', async () => {
  const f = await setup({ withMatch: false })
  const [submitted] = await as(f.users.requester, () =>
    q(
      `select public.submit_community_discovery_request($1, $2, $3, 'other', $4, null) as request_id`,
      [f.communities.source, f.communities.destination, 'Chartered accountant for my startup', 'Need professional help.'],
    ),
  )
  const request = submitted.request_id
  await as(f.users.admin, () => q(`select public.review_community_discovery_request($1, 'approve', null)`, [request]))
  await as(f.users.requester, () => q(`select * from public.unlock_community_discovery_request($1)`, [request]))
  await assert.rejects(
    as(f.users.requester, () =>
      q(`select * from public.send_connection_request($1, null, null, null, null, null, $2)`, [
        f.users.candidate,
        request,
      ]),
    ),
    /not_available/,
  )

  const g = await setup()
  const eligible = await submitAndUnlock(g)
  await asTrusted(null, () =>
    q(`delete from public.memberships where community_id = $1 and user_id = $2`, [
      g.communities.destination,
      g.users.candidate,
    ]),
  )
  await assert.rejects(
    send(g.users.requester, eligible.profile.candidate_id, eligible.profile, eligible.request),
    /not_available/,
  )
})

serialTest('duplicate requests and existing daily limits remain enforced', async () => {
  const f = await setup()
  const { request, profile } = await submitAndUnlock(f)
  assert.equal((await send(f.users.requester, profile.candidate_id, profile, request)).outcome, 'sent')
  assert.equal((await send(f.users.requester, profile.candidate_id, profile, request)).outcome, 'already_requested')
  assert.equal(
    (await asTrusted(null, () =>
      q(
        `select count(*)::int as count from public.connection_requests
          where from_user = $1 and to_user = $2 and context_discovery_request_id = $3`,
        [f.users.requester, f.users.candidate, request],
      ),
    ))[0].count,
    1,
  )

  const g = await setup()
  const eligible = await submitAndUnlock(g)
  await asTrusted(null, () =>
    q(
      `insert into public.connection_requests (from_user, to_user, status, scope, responded_at)
       select $1, $2, 'declined', 'cross_community', now() from generate_series(1, 20)`,
      [g.users.requester, g.users.admin],
    ),
  )
  await assert.rejects(
    send(g.users.requester, eligible.profile.candidate_id, eligible.profile, eligible.request),
    /daily_limit/,
  )
})

serialTest('real accounts cannot use simulated discovery entitlements for connections', async () => {
  const f = await setup({ sample: false })
  const [submitted] = await as(f.users.requester, () =>
    q(
      `select public.submit_community_discovery_request($1, $2, $3, 'other', $4, null) as request_id`,
      [f.communities.source, f.communities.destination, 'Chartered accountant for my startup', 'Need professional help.'],
    ),
  )
  const request = submitted.request_id
  await as(f.users.admin, () => q(`select public.review_community_discovery_request($1, 'approve', null)`, [request]))
  const [quote] = await as(f.users.requester, () =>
    q(`select * from public.get_discovery_unlock_quote($1)`, [request]),
  )
  assert.equal(quote.state, 'demo_only')
  const [offering] = await asTrusted(null, () =>
    q(`select id from public.offerings where user_id = $1`, [f.users.candidate]),
  )
  await assert.rejects(
    as(f.users.requester, () =>
      q(`select * from public.send_connection_request($1, null, null, $2, null, null, $3)`, [
        f.users.candidate,
        offering.id,
        request,
      ]),
    ),
    /not_available/,
  )
})
