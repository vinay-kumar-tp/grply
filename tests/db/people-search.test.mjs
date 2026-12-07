// People discovery: who appears in search_people(), what it returns, and
// what must never leak (other communities, hidden profiles or offerings,
// guests, sample people, contact details).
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
  alice: '00000000-0000-4000-8000-0000000a1201',
  bob: '00000000-0000-4000-8000-0000000b0b02',
  dina: '00000000-0000-4000-8000-0000000d1a02',
  eve: '00000000-0000-4000-8000-0000000e0e02', // hides herself from search
  carol: '00000000-0000-4000-8000-0000000ca202', // another real community
  sam: '00000000-0000-4000-8000-00000005a502', // sample person
  g1: '00000000-0000-4000-8000-0000000e1002', // guest
  g2: '00000000-0000-4000-8000-0000000e2002', // guest
}
const C = {
  r1: '50000000-0000-4000-8000-000000000001',
  r2: '50000000-0000-4000-8000-000000000002',
  demo: '50000000-0000-4000-8000-000000000003',
}
const NAMES = { alice: 'Alice Kumar', bob: 'Bob Fernandes', dina: 'Dina Shetty', eve: 'Eve Mathur', carol: 'Carol Pinto', sam: 'Sam Rao' }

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
const search = (userId, groups, opts = {}) =>
  as(userId, async () =>
    (await db.query(`select * from public.search_people($1::text[], $2, $3)`, [groups, opts.community ?? null, opts.limit ?? 50])).rows,
  )
const people = (rows) => rows.map((r) => r.user_id)

before(async () => {
  await db.exec(await readFile(path.join(root, 'tests/db/supabase-shim.sql'), 'utf8'))
  const dir = path.join(root, 'supabase/migrations')
  for (const file of (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort()) {
    await db.exec(await readFile(path.join(dir, file), 'utf8'))
  }
  for (const [key, id] of Object.entries(U)) {
    const guest = key.startsWith('g')
    await db.query(`insert into auth.users (id, email, raw_user_meta_data, is_anonymous) values ($1, $2, $3, $4)`, [
      id, guest ? null : `${key}@example.test`, { full_name: NAMES[key] ?? key }, guest,
    ])
  }
  await db.exec(`
    insert into public.communities (id, slug, name, invite_code, is_sample) values
      ('${C.r1}', 'real-one', 'Real One', 'PEOPLE01', false),
      ('${C.r2}', 'real-two', 'Real Two', 'PEOPLE02', false),
      ('${C.demo}', 'demo-one', 'Demo One', 'PEOPLE03', true);
    insert into public.memberships (community_id, user_id) values
      ('${C.r1}', '${U.alice}'), ('${C.r1}', '${U.bob}'), ('${C.r1}', '${U.dina}'), ('${C.r1}', '${U.eve}'),
      ('${C.r2}', '${U.carol}'),
      ('${C.demo}', '${U.sam}'), ('${C.demo}', '${U.g1}'), ('${C.demo}', '${U.g2}');
    update public.profiles set headline = 'Chartered accountant · D block', bio = 'Fifteen years in practice' where id = '${U.bob}';
    update public.profiles set discoverable = false where id = '${U.eve}';

    insert into public.offerings (user_id, kind, label, note, visibility, is_active) values
      ('${U.alice}', 'service', 'Maths tutoring', null, 'community', true),
      ('${U.bob}', 'product', 'Home baking', 'Eggless cakes to order', 'community', true),
      ('${U.bob}', 'skill', 'Spoken English', null, 'external', true),
      ('${U.bob}', 'skill', 'Secret salsa dancing', null, 'hidden', true),
      ('${U.bob}', 'service', 'Old drum lessons', null, 'community', false),
      ('${U.bob}', 'interest', 'Photography', null, 'community', true),
      ('${U.dina}', 'service', 'Maths tutoring', 'Class 8 to 12', 'community', true),
      ('${U.dina}', 'skill', 'Python coding', null, 'community', true),
      ('${U.dina}', 'interest', 'Photography', null, 'community', true),
      ('${U.eve}', 'service', 'Maths tutoring', null, 'external', true),
      ('${U.carol}', 'service', 'Maths tutoring', null, 'external', true),
      ('${U.sam}', 'service', 'Maths tutoring', null, 'external', true),
      ('${U.g1}', 'service', 'Maths tutoring', null, 'community', true);

    insert into public.profile_contacts (user_id, method, value) values ('${U.bob}', 'whatsapp', '+91 98450 77777');
  `)
})

// --- finding people --------------------------------------------------------------

test('finds fellow members by what they offer, never yourself', async () => {
  const rows = await search(U.alice, ['maths'])
  assert.deepEqual(people(rows), [U.dina], 'not Alice herself, not hidden Eve, not Carol, not sample Sam')
  assert.equal(rows[0].offering_label, 'Maths tutoring')
  assert.equal(rows[0].offering_kind, 'service')
  assert.deepEqual(rows[0].offering_terms, ['maths'])
})

test('one result per person, even when several offerings match', async () => {
  const rows = await search(U.alice, ['baking', 'english'])
  assert.deepEqual(people(rows), [U.bob])
})

test('name, what they do, bio and interests are searchable', async () => {
  assert.deepEqual((await search(U.alice, ['fernandes']))[0].name_terms, ['fernandes'])
  assert.deepEqual((await search(U.alice, ['accountant']))[0].headline_terms, ['accountant'])
  assert.deepEqual(people(await search(U.alice, ['practice'])), [U.bob], 'bio')
  const photo = await search(U.alice, ['photography'])
  assert.deepEqual(people(photo).sort(), [U.bob, U.dina].sort())
  assert.ok(photo.every((r) => r.offering_kind === 'interest'))
})

test('typos and word forms match, like knowledge search', async () => {
  assert.deepEqual(people(await search(U.alice, ['pyhton'])), [], 'too far')
  assert.deepEqual(people(await search(U.alice, ['phtography'])).sort(), [U.bob, U.dina].sort(), 'one-letter typo')
  assert.deepEqual(people(await search(U.alice, ['cakes'])), [U.bob], 'offering note, plural')
})

// --- privacy -------------------------------------------------------------------------

test('hidden and inactive offerings are never searched', async () => {
  assert.deepEqual(await search(U.alice, ['salsa']), [], 'hidden offering')
  assert.deepEqual(await search(U.alice, ['drum']), [], 'inactive offering')
})

test('a member who turned discovery off is not found, even with visible offerings', async () => {
  assert.ok(!people(await search(U.alice, ['mathur'])).includes(U.eve), 'not by name')
  assert.ok(!people(await search(U.alice, ['maths'])).includes(U.eve), 'not by an "external" offering')
  await as(U.eve, () => db.query(`update public.profiles set discoverable = true where id = $1`, [U.eve]))
  assert.ok(people(await search(U.alice, ['maths'])).includes(U.eve), 'found once she allows it')
  await as(U.eve, () => db.query(`update public.profiles set discoverable = false where id = $1`, [U.eve]))
})

test('hiding from people search also hides you from cross-community discovery', async () => {
  // Eve's community and Eve herself both allow outsiders to find her offerings.
  await db.exec(`
    update public.communities set discovery_policy = 'opted_in', allow_name_external = true where id = '${C.r1}';
    update public.memberships set discoverable_externally = true where user_id = '${U.eve}';
    -- Phase 4A reciprocity: Carol's own community must take part for her to search others.
    update public.communities set discovery_policy = 'opted_in' where id = '${C.r2}';
  `)
  const external = () => as(U.carol, async () => (await db.query(`select user_id from public.search_people_external($1)`, [['maths', 'tutoring']])).rows.map((r) => r.user_id))
  try {
    assert.ok(!(await external()).includes(U.eve), 'hidden from people search: hidden from outsiders too')
    await as(U.eve, () => db.query(`update public.profiles set discoverable = true where id = $1`, [U.eve]))
    assert.ok((await external()).includes(U.eve), 'found by outsiders once she allows people search again')
  } finally {
    await as(U.eve, () => db.query(`update public.profiles set discoverable = false where id = $1`, [U.eve]))
    await db.exec(`
      update public.communities set discovery_policy = 'off' where id in ('${C.r1}', '${C.r2}');
      update public.memberships set discoverable_externally = false where user_id = '${U.eve}';
    `)
  }
})

test('only the member can change their own discoverability', async () => {
  await as(U.alice, async () => {
    const res = await db.query(`update public.profiles set discoverable = true where id = $1`, [U.eve])
    assert.equal(res.affectedRows, 0)
  })
})

test('only your own communities: no other community, even when asked for by id', async () => {
  assert.deepEqual(await search(U.alice, ['pinto']), [], 'Carol is in a community Alice is not in')
  assert.deepEqual(await search(U.alice, ['maths'], { community: C.r2 }), [], 'naming another community gives nothing')
  assert.deepEqual(people(await search(U.alice, ['maths'], { community: C.r1 })), [U.dina])
  assert.deepEqual(people(await search(U.carol, ['maths'])), [], 'Carol alone in her community')
})

test('removing someone from the community removes them from search', async () => {
  await db.query(`delete from public.memberships where community_id = $1 and user_id = $2`, [C.r1, U.dina])
  assert.deepEqual(await search(U.alice, ['python']), [])
  await db.query(`insert into public.memberships (community_id, user_id) values ($1, $2)`, [C.r1, U.dina])
})

test('guests find sample people only, never other guests; real members never find sample people', async () => {
  const guest = await search(U.g2, ['maths'])
  assert.deepEqual(people(guest), [U.sam], 'not guest one')
  assert.equal(guest[0].is_sample, true)
  assert.ok(!people(await search(U.alice, ['maths'])).includes(U.sam))
  assert.deepEqual(await search(U.g2, ['fernandes']), [], 'guests never find real members')
})

test('no contact details are ever returned or searchable', async () => {
  const rows = await search(U.alice, ['baking'])
  const columns = Object.keys(rows[0])
  assert.ok(!columns.some((c) => /phone|email|contact|value|method/.test(c)), `columns: ${columns}`)
  assert.ok(!JSON.stringify(rows).includes('98450'))
  assert.deepEqual(await search(U.alice, ['98450', '77777']), [], 'contact values are not searched')
  assert.deepEqual(await search(U.alice, ['bob@example.test']), [])
})

test('results do not leak through counts: hidden content returns nothing at all', async () => {
  assert.equal((await search(U.alice, ['salsa', 'mathur', 'pinto', 'sam'])).length, 0)
})

test('stable ordering and limits', async () => {
  const first = people(await search(U.alice, ['photography']))
  assert.deepEqual(first, people(await search(U.alice, ['photography'])))
  assert.deepEqual(first, [U.bob, U.dina], 'ties: by name (Bob, then Dina)')
  assert.equal((await search(U.alice, ['photography'], { limit: 1 })).length, 1)
  assert.equal((await search(U.alice, ['photography'], { limit: 9999 })).length, 2, 'limit is capped')
})

test('malformed input returns nothing rather than failing', async () => {
  assert.deepEqual(await search(U.alice, []), [])
  assert.deepEqual(await search(U.alice, null), [])
  assert.deepEqual(await search(U.alice, ['', 'a']), [])
  assert.deepEqual(await search(U.alice, ["'); delete from profiles; --"]), [])
  assert.deepEqual(await search(U.alice, ['maths'.repeat(40)]), [])
  const [{ n }] = (await db.query(`select count(*)::int as n from public.profiles`)).rows
  assert.equal(n, Object.keys(U).length)
})

test('signed-out visitors cannot search people', async () => {
  await assert.rejects(search(null, ['maths']), /permission denied/)
})
