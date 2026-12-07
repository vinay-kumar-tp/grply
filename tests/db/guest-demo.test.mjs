// Guest demo rules (Phase 1): guests are Supabase anonymous users.
// They only ever meet sample communities and sample people, never real
// members, and never each other.
//
// Run with: npm run test:db

import { test, before } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const db = new PGlite({ extensions: { pg_trgm } })

const U = {
  realAsha: '00000000-0000-4000-8000-0000000a5a01', // real account, real community
  sampleLakshmi: '00000000-0000-4000-8000-00000001a001', // sample person
  sampleArjun: '00000000-0000-4000-8000-00000001a002', // sample person, other sample community too
  guestOne: '00000000-0000-4000-8000-00000009e001',
  guestTwo: '00000000-0000-4000-8000-00000009e002',
}
const C = {
  real: '20000000-0000-4000-8000-000000000001',
  demo: '20000000-0000-4000-8000-000000000002',
  demoWheels: '20000000-0000-4000-8000-000000000003',
}

async function as(userId, fn) {
  const claims = userId ? JSON.stringify({ sub: userId, role: 'authenticated' }) : ''
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [claims])
  await db.exec(`set role ${userId ? 'authenticated' : 'anon'}`)
  try {
    return await fn()
  } finally {
    await db.exec('reset role')
    await db.query(`select set_config('request.jwt.claims', '', false)`)
  }
}
const rows = async (sql, params) => (await db.query(sql, params)).rows
const ids = (list, key = 'id') => list.map((r) => r[key]).sort()

before(async () => {
  await db.exec(await readFile(path.join(root, 'tests/db/supabase-shim.sql'), 'utf8'))
  const dir = path.join(root, 'supabase/migrations')
  for (const file of (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort()) {
    await db.exec(await readFile(path.join(dir, file), 'utf8'))
  }

  const people = [
    [U.realAsha, 'Asha Krishnan', false],
    [U.sampleLakshmi, 'Lakshmi Raghavan', false],
    [U.sampleArjun, 'Arjun Menon', false],
    [U.guestOne, null, true],
    [U.guestTwo, null, true],
  ]
  for (const [id, name, anonymous] of people) {
    await db.query(
      `insert into auth.users (id, email, raw_user_meta_data, is_anonymous) values ($1, $2, $3, $4)`,
      [id, anonymous ? null : `${id}@example.test`, name ? { full_name: name } : {}, anonymous],
    )
  }
  await db.exec(`
    insert into public.communities (id, slug, name, invite_code, discovery_policy, allow_name_external, is_sample) values
      ('${C.real}',       'real-society',  'Real Society',          'REAL0001',   'opted_in', true, false),
      ('${C.demo}',       'sample-banyan', 'Banyan Grove (sample)', 'BANYANDEMO', 'opted_in', true, true),
      ('${C.demoWheels}', 'sample-wheels', 'Wheels (sample)',       'WHEELSDEMO', 'opted_in', true, true);
    insert into public.memberships (community_id, user_id, discoverable_externally) values
      ('${C.real}',       '${U.realAsha}',      true),
      ('${C.demo}',       '${U.sampleLakshmi}', false),
      ('${C.demoWheels}', '${U.sampleArjun}',   true);
    insert into public.offerings (user_id, kind, label, visibility) values
      ('${U.realAsha}',      'service', 'Scooter servicing', 'external'),
      ('${U.sampleLakshmi}', 'service', 'Maths tutoring',    'community'),
      ('${U.sampleArjun}',   'product', 'Scooter for sale',  'external');
  `)
})

test('a guest joins the demo community from its invite code', async () => {
  const [joined] = await as(U.guestOne, () => rows(`select public.join_community('banyandemo') as id`))
  assert.equal(joined.id, C.demo)
  const people = await as(U.guestOne, () => rows(`select id from public.profiles`))
  assert.deepEqual(ids(people), [U.guestOne, U.sampleLakshmi].sort(), 'sees the sample neighbours and themselves')
})

test('a guest cannot join a real community', async () => {
  await assert.rejects(as(U.guestOne, () => rows(`select public.join_community('REAL0001')`)), /Guests can only explore demo/)
})

test('a real account cannot join a demo community', async () => {
  await assert.rejects(as(U.realAsha, () => rows(`select public.join_community('BANYANDEMO')`)), /demo community/)
})

test('guests never see other guests', async () => {
  await as(U.guestTwo, () => rows(`select public.join_community('BANYANDEMO')`))
  await as(U.guestOne, () =>
    db.query(`update public.profiles set display_name = 'Guest One', headline = 'Exploring' where id = $1`, [U.guestOne]),
  )
  await as(U.guestOne, () =>
    db.query(`insert into public.offerings (user_id, kind, label) values ($1, 'interest', 'Cycling')`, [U.guestOne]),
  )

  const profiles = await as(U.guestTwo, () => rows(`select id from public.profiles`))
  const members = await as(U.guestTwo, () => rows(`select user_id from public.memberships`))
  const offerings = await as(U.guestTwo, () => rows(`select user_id from public.offerings`))
  assert.ok(!ids(profiles).includes(U.guestOne), 'no other guest profiles')
  assert.ok(!ids(members, 'user_id').includes(U.guestOne), 'no other guests in member lists')
  assert.ok(!ids(offerings, 'user_id').includes(U.guestOne), 'no other guests\' offerings')
  assert.ok(ids(members, 'user_id').includes(U.guestTwo), 'but you still see yourself')
})

test('invite previews count real members only', async () => {
  const [preview] = await as(null, () => rows(`select * from public.preview_community('BANYANDEMO')`))
  assert.equal(preview.is_sample, true)
  assert.equal(Number(preview.member_count), 1, 'two guests joined, but only the sample person counts')
})

test('guests discover only sample people beyond their community', async () => {
  const found = await as(U.guestOne, () => rows(`select user_id from public.search_people_external(array['scooter'])`))
  assert.deepEqual(ids(found, 'user_id'), [U.sampleArjun], 'not the real member offering scooter servicing')
  const realFound = await as(U.realAsha, () => rows(`select user_id from public.search_people_external(array['scooter'])`))
  assert.ok(!ids(realFound, 'user_id').includes(U.sampleArjun), 'real users never see sample people')
})

test('nobody can send a connection request to a guest', async () => {
  await assert.rejects(
    as(U.guestTwo, () => db.query(`select * from public.send_connection_request($1)`, [U.guestOne])),
    /not_available/,
  )
  await assert.rejects(
    as(U.guestTwo, () =>
      db.query(`insert into public.connection_requests (from_user, to_user) values ($1, $2)`, [U.guestTwo, U.guestOne])),
    /permission denied/,
  )
})

test('a guest can save their own profile, offerings and discovery choice', async () => {
  await as(U.guestTwo, async () => {
    await db.query(`update public.profiles set display_name = 'Meena', onboarded_at = now() where id = $1`, [U.guestTwo])
    await db.query(`insert into public.offerings (user_id, kind, label, visibility) values ($1, 'skill', 'Spoken English', 'external')`, [U.guestTwo])
    await db.query(`insert into public.profile_contacts (user_id, method, value) values ($1, 'whatsapp', '+91 98450 00000')`, [U.guestTwo])
    const res = await db.query(`update public.memberships set discoverable_externally = true where user_id = $1`, [U.guestTwo])
    assert.equal(res.affectedRows, 1)
  })
  const found = await as(U.guestOne, () => rows(`select user_id from public.search_people_external(array['spoken', 'english'])`))
  assert.equal(found.length, 0, 'even when discoverable, a guest is never shown to others')
})

test('a guest cannot change sample people, sample communities, or other guests', async () => {
  const before = await rows(
    `select (select count(*) from public.offerings) as offerings,
            (select count(*) from public.memberships) as memberships,
            (select string_agg(display_name || coalesce(headline, ''), ',' order by id) from public.profiles) as profiles,
            (select string_agg(name || discovery_policy, ',' order by id) from public.communities) as communities`,
  )
  await as(U.guestOne, async () => {
    const attempts = [
      [`update public.profiles set headline = 'hacked' where id <> $1`, [U.guestOne]],
      [`update public.offerings set label = 'hacked' where user_id <> $1`, [U.guestOne]],
      [`delete from public.offerings where user_id <> $1`, [U.guestOne]],
      [`delete from public.memberships where user_id <> $1`, [U.guestOne]],
      [`update public.memberships set discoverable_externally = false where user_id <> $1`, [U.guestOne]],
      [`update public.communities set discovery_policy = 'off'`, []],
    ]
    for (const [sql, params] of attempts) {
      try {
        const res = await db.query(sql, params)
        assert.equal(res.affectedRows ?? 0, 0, `no rows changed: ${sql}`)
      } catch (error) {
        assert.match(String(error), /permission denied|row-level security/, sql)
      }
    }
  })
  const after = await rows(
    `select (select count(*) from public.offerings) as offerings,
            (select count(*) from public.memberships) as memberships,
            (select string_agg(display_name || coalesce(headline, ''), ',' order by id) from public.profiles) as profiles,
            (select string_agg(name || discovery_policy, ',' order by id) from public.communities) as communities`,
  )
  assert.deepEqual(after, before, 'shared data is untouched')
})

test('leaving the demo only removes the guest\'s own membership', async () => {
  const before = await rows(`select count(*)::int as n from public.memberships where community_id = $1`, [C.demo])
  await as(U.guestOne, () => db.query(`delete from public.memberships where user_id = $1 and community_id = $2`, [U.guestOne, C.demo]))
  const after = await rows(`select count(*)::int as n from public.memberships where community_id = $1`, [C.demo])
  assert.equal(after[0].n, before[0].n - 1)
  const lakshmiStill = await rows(`select 1 from public.memberships where user_id = $1`, [U.sampleLakshmi])
  assert.equal(lakshmiStill.length, 1)
})

test('sample communities stay isolated from each other for a guest', async () => {
  const [joined] = await as(U.guestOne, () => rows(`select public.join_community('BANYANDEMO') as id`))
  assert.equal(joined.id, C.demo)
  const communities = await as(U.guestOne, () => rows(`select id from public.communities`))
  assert.deepEqual(ids(communities), [C.demo], 'only the community they joined')
  const members = await as(U.guestOne, () => rows(`select distinct community_id from public.memberships`))
  assert.deepEqual(ids(members, 'community_id'), [C.demo], 'no member lists from other sample communities')
  const arjun = await as(U.guestOne, () => rows(`select id from public.profiles where id = $1`, [U.sampleArjun]))
  assert.equal(arjun.length, 0, 'a person only in another sample community is not visible directly')
})
