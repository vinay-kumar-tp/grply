// Phase 4A: discovery and connection requests across communities. Two
// independent permissions (the community's and the member's), reciprocity for
// searchers, nothing beyond what members agreed to show, and every existing
// connection rule still in force.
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

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const U = {
  asha: id(1), // A, admin, said yes: the searcher
  farooq: id(2), // A, said no
  jaya: id(3), // A, said yes: same community as Asha
  bala: id(11), // B, said yes, shows a scooter
  chitra: id(12), // B, said no
  esha: id(13), // B, said yes, but hidden from people search
  hari: id(14), // B admin
  kiran: id(15), // B, said yes
  lina: id(16), // B, said yes, but shows nothing to other communities
  mona: id(17), // B, said yes
  dev: id(21), // C (community off), said yes
  gita: id(22), // C, searcher in a community that doesn't take part
  sam: id(31), // sample person in S1, said yes
  g1: id(41), // guest in S2
}
const C = { a: id(101), b: id(102), c: id(103), s1: id(104), s2: id(105) }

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
const q = async (sql, params) => (await db.query(sql, params)).rows
const search = (who, groups, limit = null) =>
  asTrusted(who, () => q(`select * from public.search_people_external($1, coalesce($2, 30))`, [groups, limit]))
const ids = (rows) => rows.map((r) => r.user_id)
const send = async (from, to, extra = {}) =>
  (await as(from, () => q(`select * from public.send_connection_request($1, $2, null, $3)`, [to, extra.note ?? null, extra.offering ?? null])))[0]
const respond = (who, req, accept) => as(who, () => q(`select public.respond_connection_request($1, $2)`, [req, accept]))
const contacts = (who, others) => as(who, () => q(`select value from public.connection_contacts($1)`, [others]))
const consent = (who, community, on) =>
  as(who, () => db.query(`update public.memberships set discoverable_externally = $3 where user_id = $1 and community_id = $2`, [who, community, on]))

before(async () => {
  await db.exec(await readFile(path.join(root, 'tests/db/supabase-shim.sql'), 'utf8'))
  const dir = path.join(root, 'supabase/migrations')
  for (const file of (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort()) {
    await db.exec(await readFile(path.join(dir, file), 'utf8'))
  }
  for (const [key, uid] of Object.entries(U)) {
    const guest = key === 'g1'
    await db.query(`insert into auth.users (id, email, raw_user_meta_data, is_anonymous) values ($1, $2, $3, $4)`, [
      uid, guest ? null : `${key}@example.test`, { full_name: `${key[0].toUpperCase()}${key.slice(1)} Test` }, guest,
    ])
  }
  await db.exec(`
    insert into public.communities (id, slug, name, invite_code, discovery_policy, allow_name_external, is_sample) values
      ('${C.a}', 'xcomm-banyan', 'Banyan Test', 'XCOMM001', 'opted_in', true, false),
      ('${C.b}', 'xcomm-lakeview', 'Lakeview Test', 'XCOMM002', 'opted_in', false, false),
      ('${C.c}', 'xcomm-quiet', 'Quiet Test', 'XCOMM003', 'off', true, false),
      ('${C.s1}', 'xcomm-sample-one', 'Sample One', 'XCOMM004', 'opted_in', true, true),
      ('${C.s2}', 'xcomm-sample-two', 'Sample Two', 'XCOMM005', 'opted_in', true, true);
    insert into public.memberships (community_id, user_id, role, discoverable_externally) values
      ('${C.a}', '${U.asha}', 'admin', true), ('${C.a}', '${U.farooq}', 'member', false), ('${C.a}', '${U.jaya}', 'member', true),
      ('${C.b}', '${U.bala}', 'member', true), ('${C.b}', '${U.chitra}', 'member', false), ('${C.b}', '${U.esha}', 'member', true),
      ('${C.b}', '${U.hari}', 'admin', false), ('${C.b}', '${U.kiran}', 'member', true), ('${C.b}', '${U.lina}', 'member', true),
      ('${C.b}', '${U.mona}', 'member', true),
      ('${C.c}', '${U.dev}', 'member', true), ('${C.c}', '${U.gita}', 'member', false),
      ('${C.s1}', '${U.sam}', 'member', true), ('${C.s2}', '${U.g1}', 'member', false);
    update public.profiles set discoverable = false where id = '${U.esha}';
    update public.profiles set headline = 'Mechanic · Tower 4', bio = 'Twenty years with two-wheelers', locality = 'Lakeview' where id = '${U.bala}';
    insert into public.offerings (id, user_id, kind, label, note, visibility) values
      ('${id(201)}', '${U.bala}', 'product', 'Scooter for sale', 'Activa 2019, single owner', 'external'),
      ('${id(202)}', '${U.bala}', 'skill', 'Secret recipe', null, 'hidden'),
      ('${id(203)}', '${U.bala}', 'service', 'Cycling lessons', null, 'community'),
      ('${id(204)}', '${U.bala}', 'service', 'Bike puncture repair', null, 'external'),
      ('${id(205)}', '${U.chitra}', 'service', 'Scooter servicing', null, 'external'),
      ('${id(206)}', '${U.esha}', 'service', 'Scooter detailing', null, 'external'),
      ('${id(207)}', '${U.kiran}', 'service', 'Scooter loans', null, 'external'),
      ('${id(208)}', '${U.lina}', 'service', 'Scooter washing', null, 'community'),
      ('${id(209)}', '${U.mona}', 'service', 'Scooter rentals', null, 'external'),
      ('${id(210)}', '${U.dev}', 'service', 'Scooter repair', null, 'external'),
      ('${id(211)}', '${U.jaya}', 'service', 'Scooter lessons', null, 'external'),
      ('${id(212)}', '${U.sam}', 'product', 'Scooter (sample)', null, 'external'),
      ('${id(213)}', '${U.asha}', 'service', 'Home baking', null, 'external');
    insert into public.profile_contacts (user_id, method, value, share_with_connections) values
      ('${U.bala}', 'whatsapp', '+91 98450 70707', true);
  `)
  await q(
    `insert into public.connection_requests
     (from_user, to_user, context_offering_id, scope)
     values ($1, $2, $3, 'cross_community')`,
    [U.asha, U.bala, id(201)],
  )
})

// --- community permission --------------------------------------------------------------

test('a community takes part only when its admin says so: off by default', async () => {
  await q(`insert into public.communities (id, slug, name, invite_code) values ($1, 'xcomm-new', 'New Test', 'XCOMM009')`, [id(109)])
  assert.equal((await q(`select discovery_policy from public.communities where id = $1`, [id(109)]))[0].discovery_policy, 'off')
})

test('only that community\'s admin can turn it on or off', async () => {
  for (const who of [U.bala, U.asha]) {
    const res = await as(who, () => db.query(`update public.communities set discovery_policy = 'off' where id = $1`, [C.b]))
    assert.equal(res.affectedRows, 0, `${who} is not Lakeview's admin`)
  }
  assert.equal((await q(`select discovery_policy from public.communities where id = $1`, [C.b]))[0].discovery_policy, 'opted_in')
  await assert.rejects(as(U.hari, () => q(`update public.communities set is_sample = true where id = $1`, [C.b])), /permission denied/)
})

test('a community that takes no part contributes no one, and its members cannot search others', async () => {
  assert.ok(!ids(await search(U.asha, ['scooter'])).includes(U.dev), 'Dev said yes, but Quiet Test is off')
  assert.deepEqual(await search(U.gita, ['scooter']), [], 'Gita\'s community is off: no external search at all')
  assert.deepEqual(await search(U.gita, ['bala']), [])
})

test('turning the community off removes its members at once; on again brings them back', async () => {
  assert.ok(ids(await search(U.asha, ['scooter'])).includes(U.bala))
  await as(U.hari, () => q(`update public.communities set discovery_policy = 'off' where id = $1`, [C.b]))
  assert.deepEqual(ids(await search(U.asha, ['scooter'])), [], 'nobody from Lakeview')
  await as(U.hari, () => q(`update public.communities set discovery_policy = 'opted_in' where id = $1`, [C.b]))
  assert.ok(ids(await search(U.asha, ['scooter'])).includes(U.bala))
})

// --- member consent ---------------------------------------------------------------------

test('a new member starts with external discovery off', async () => {
  await as(U.gita, () => q(`select public.join_community('XCOMM002')`))
  const [m] = await q(`select discoverable_externally from public.memberships where user_id = $1 and community_id = $2`, [U.gita, C.b])
  assert.equal(m.discoverable_externally, false)
  await q(`delete from public.memberships where user_id = $1 and community_id = $2`, [U.gita, C.b])
})

test('only the member can change their own consent', async () => {
  const res = await as(U.hari, () => db.query(`update public.memberships set discoverable_externally = false where user_id = $1`, [U.bala]))
  assert.equal(res.affectedRows, 0, 'not even their community admin')
  assert.equal((await q(`select discoverable_externally from public.memberships where user_id = $1`, [U.bala]))[0].discoverable_externally, true)
})

test('people who said no, or are hidden from people search, never appear', async () => {
  const found = ids(await search(U.asha, ['scooter']))
  assert.ok(!found.includes(U.chitra), 'Chitra said no')
  assert.ok(!found.includes(U.esha), 'Esha is hidden from people search')
  assert.ok(!found.includes(U.lina), 'Lina shows nothing to other communities')
})

test('saying no takes effect at once, in search and in profile lookups', async () => {
  await consent(U.bala, C.b, false)
  assert.ok(!ids(await search(U.asha, ['scooter'])).includes(U.bala))
  assert.deepEqual(await as(U.asha, () => q(`select id from public.profiles where id = $1`, [U.bala])), [], 'no profile either')
  assert.deepEqual(await as(U.asha, () => q(`select label from public.offerings where user_id = $1`, [U.bala])), [])
  await consent(U.bala, C.b, true)
})

test('only what members agreed to show: first name and initial, photo, offerings for other communities', async () => {
  const [bala] = (await search(U.asha, ['scooter'])).filter((r) => r.user_id === U.bala)
  assert.deepEqual(
    Object.keys(bala).sort(),
    ['avatar_url', 'community_name', 'display_name', 'name_terms', 'offering_id', 'offering_kind', 'offering_label', 'offering_terms', 'other_offerings', 'user_id'],
    'no headline, bio, locality, contact or membership columns',
  )
  assert.equal(bala.display_name, 'Bala T.')
  assert.equal(bala.offering_label, 'Scooter for sale')
  assert.deepEqual(bala.other_offerings, ['Bike puncture repair'], 'never the hidden or community-only ones')
  assert.equal(bala.community_name, null, 'Lakeview does not allow its name to be shown')
  const text = JSON.stringify(await search(U.asha, ['scooter']))
  for (const secret of ['Secret recipe', 'Cycling lessons', 'Mechanic', 'Twenty years', 'Lakeview', '98450', 'Activa']) {
    assert.ok(!text.includes(secret), `${secret} never appears`)
  }
})

// --- search ---------------------------------------------------------------------------------

test('finds opted-in people elsewhere by what they offer, typos included, or by first name', async () => {
  const found = ids(await search(U.asha, ['scooter']))
  assert.deepEqual(found.sort(), [U.bala, U.kiran, U.mona].sort())
  assert.ok(ids(await search(U.asha, ['scootr'])).includes(U.bala), 'typo')
  assert.ok(ids(await search(U.asha, ['puncture'])).includes(U.bala), 'another offering')
  assert.deepEqual(ids(await search(U.asha, ['bala'])), [U.bala], 'first name')
  assert.deepEqual(await search(U.asha, ['test']), [], 'never by surname, which isn\'t shown')
})

test('your own communities\' members are not "elsewhere"', async () => {
  assert.ok(!ids(await search(U.asha, ['scooter'])).includes(U.jaya), 'Jaya is in Asha\'s community')
  // …and people search inside the community still finds her as before.
  const inside = await as(U.asha, () => q(`select user_id from public.search_people($1, $2)`, [['scooter'], C.a]))
  assert.ok(ids(inside).includes(U.jaya))
})

test('limits and pagination never reveal more people', async () => {
  assert.equal((await search(U.asha, ['scooter'], 1)).length, 1)
  assert.equal((await search(U.asha, ['scooter'], 10000)).length, 3, 'capped, and only eligible people')
  assert.equal((await search(U.asha, ['scooter'], -5)).length, 1)
})

test('malformed or hostile input returns nothing it shouldn\'t, and never fails', async () => {
  for (const groups of [[], null, [''], ['a'], ['%'], ["'); drop table profiles; --"], Array(50).fill('x'.repeat(500)), ['scooter|scooters|%|_']]) {
    const rows = await search(U.asha, groups)
    assert.ok(rows.every((r) => [U.bala, U.kiran, U.mona].includes(r.user_id)), JSON.stringify(groups).slice(0, 40))
  }
  await assert.rejects(
    as(U.asha, () => q(`select * from public.search_people_external($1)`, [['scooter']])),
    /permission denied/,
  )
  await assert.rejects(as(null, () => q(`select * from public.search_people_external($1)`, [['scooter']])), /permission denied/)
})

test('sample and real communities never meet; guests see only sample people', async () => {
  assert.ok(!ids(await search(U.asha, ['scooter'])).includes(U.sam))
  assert.deepEqual(ids(await search(U.g1, ['scooter'])), [U.sam])
  assert.ok(!ids(await search(U.g1, ['bala'])).length, 'real people never reach guests')
})

// --- connection requests across communities --------------------------------------------

test('eligible cross-community requests are blocked until the approved discovery flow exists', async () => {
  await assert.rejects(send(U.asha, U.mona), /cross_community_approval_required/)
  const [row] = await q(`select scope, context_community_id, context_offering_id from public.connection_requests where from_user = $1 and to_user = $2`, [U.asha, U.bala])
  assert.equal(row.scope, 'cross_community')
  assert.equal(row.context_community_id, null, 'no shared community to name')
  assert.equal(row.context_offering_id, id(201))
})

test('ineligible requests are refused by the database, with the same message', async () => {
  for (const [from, to, why] of [
    [U.farooq, U.bala, 'the sender said no'],
    [U.asha, U.chitra, 'the recipient said no'],
    [U.asha, U.dev, 'the recipient\'s community is off'],
    [U.gita, U.bala, 'the sender\'s community is off'],
    [U.asha, U.esha, 'hidden from people search'],
    [U.asha, U.lina, 'shows nothing to other communities'],
    [U.asha, U.sam, 'sample person'],
    [U.g1, U.bala, 'guest to a real member'],
    [U.g1, U.sam, 'guest who has not said yes'],
  ]) {
    await assert.rejects(send(from, to), /not_available/, why)
  }
  // A community-only offering can't be used as context across communities.
  await assert.rejects(send(U.asha, U.kiran, { offering: id(203) }), /cross_community_approval_required/)
})

// What each side may see across communities is exactly what the external
// discovery consent promises: first name and initial, photo, offerings marked
// for other communities. Never the profile row (surname, headline, bio,
// locality), pending or accepted, from either side, through any path.
const profileRow = (who, other) => as(who, () => q(`select * from public.profiles where id = $1`, [other]))
const offeringsOf = (who, other) => as(who, async () => (await q(`select label from public.offerings where user_id = $1 order by label`, [other])).map((r) => r.label))
const cardOf = (who, others) => as(who, () => q(`select * from public.connection_people($1)`, [others]))

test('pending: neither side can read the other\'s profile; both get only the card; the recipient sees offerings for other communities', async () => {
  await q(`update public.profiles set headline = 'Pastry chef', bio = 'Private bio text', locality = 'Banyan Road' where id = $1`, [U.asha])
  // Bala (asked) cannot read Asha's profile row, through the table or a join.
  assert.deepEqual(await profileRow(U.bala, U.asha), [])
  assert.deepEqual(await as(U.bala, () => q(`select p.bio from public.connection_requests c join public.profiles p on p.id = c.from_user`)), [])
  // He gets her card, and the offerings she shows other communities.
  const [asha] = await cardOf(U.bala, [U.asha])
  assert.deepEqual(asha, { user_id: U.asha, display_name: 'Asha T.', avatar_url: null })
  assert.deepEqual(await offeringsOf(U.bala, U.asha), ['Home baking'])
  // Asha (asking) cannot read Bala's profile either; card only, and no extra offerings through the table.
  assert.deepEqual(await profileRow(U.asha, U.bala), [])
  const card = await cardOf(U.asha, [U.bala, U.chitra])
  assert.deepEqual(card.map((r) => [r.user_id, r.display_name]), [[U.bala, 'Bala T.']], 'nobody she has no request with')
  assert.deepEqual(Object.keys(card[0]).sort(), ['avatar_url', 'display_name', 'user_id'])
  assert.deepEqual(await offeringsOf(U.asha, U.bala), [], 'the sender sees offerings only through search, not the table')
  await assert.rejects(as(null, () => q(`select * from public.connection_people($1)`, [[U.bala]])), /permission denied/)
  // Nothing private anywhere in what Bala can read about Asha.
  const everything = JSON.stringify([await cardOf(U.bala, [U.asha]), await offeringsOf(U.bala, U.asha), await as(U.bala, () => q(`select * from public.connection_requests`))])
  for (const secret of ['Pastry chef', 'Private bio text', 'Banyan Road', 'Asha Test']) assert.ok(!everything.includes(secret), secret)
})

test('accepted: still no profile row across communities; contact only if shared; sharing off hides it again', async () => {
  assert.deepEqual(await contacts(U.asha, [U.bala]), [])
  assert.deepEqual(await as(U.asha, () => q(`select * from public.profile_contacts where user_id = $1`, [U.bala])), [])
  const req = (await q(`select id from public.connection_requests where from_user = $1 and to_user = $2 and status = 'pending'`, [U.asha, U.bala]))[0].id
  await respond(U.bala, req, true)
  assert.equal((await contacts(U.asha, [U.bala]))[0].value, '+91 98450 70707')
  await as(U.bala, () => q(`update public.profile_contacts set share_with_connections = false where user_id = $1`, [U.bala]))
  assert.deepEqual(await contacts(U.asha, [U.bala]), [])
  await as(U.bala, () => q(`update public.profile_contacts set share_with_connections = true where user_id = $1`, [U.bala]))
  // The profile row stays private both ways: no surname, headline, bio or locality.
  assert.deepEqual(await profileRow(U.asha, U.bala), [])
  assert.deepEqual(await profileRow(U.bala, U.asha), [])
  assert.deepEqual((await cardOf(U.asha, [U.bala]))[0].display_name, 'Bala T.')
  // Offerings: what each shows other communities, both ways; never hidden or community-only ones.
  assert.deepEqual(await offeringsOf(U.asha, U.bala), ['Bike puncture repair', 'Scooter for sale'])
  assert.deepEqual(await offeringsOf(U.bala, U.asha), ['Home baking'])
})

test('blocks, removals, cooldowns and limits still apply across communities', async () => {
  await q(
    `insert into public.connection_requests (from_user, to_user, context_offering_id, scope)
     values ($1, $2, $3, 'cross_community')`,
    [U.asha, U.kiran, id(207)],
  )
  // Block: Kiran blocks Asha (possible because she once asked him); he disappears
  // from her search and requests fail both ways.
  await as(U.kiran, () => q(`select public.block_member($1)`, [U.asha]))
  assert.equal((await q(`select count(*)::int as n from public.member_blocks where blocker_id = $1 and blocked_id = $2`, [U.kiran, U.asha]))[0].n, 1)
  assert.ok(!ids(await search(U.asha, ['scooter'])).includes(U.kiran), 'blocked people never appear')
  await assert.rejects(send(U.asha, U.kiran), /not_available/)
  await assert.rejects(send(U.kiran, U.asha), /not_available/)
  // Blocking also revokes the card, and offerings through the table.
  assert.deepEqual(await cardOf(U.asha, [U.kiran]), [])
  assert.deepEqual(await cardOf(U.kiran, [U.asha]), [])
  // Removal: Asha removes Bala; Bala can't ask Asha for 30 days; contact and offerings gone.
  await as(U.asha, () => q(`select public.remove_connection($1)`, [U.bala]))
  assert.deepEqual(await contacts(U.asha, [U.bala]), [])
  assert.deepEqual(await offeringsOf(U.asha, U.bala), [], 'no offerings once the connection ends')
  assert.deepEqual(await offeringsOf(U.bala, U.asha), [])
  assert.deepEqual(await profileRow(U.asha, U.bala), [])
  // The card stays for 30 days so the ended connection can be shown; a block ends it at once.
  assert.equal((await cardOf(U.bala, [U.asha])).length, 1)
  await as(U.bala, () => q(`select public.block_member($1)`, [U.asha]))
  assert.deepEqual(await cardOf(U.bala, [U.asha]), [])
  assert.deepEqual(await cardOf(U.asha, [U.bala]), [])
  await as(U.bala, () => q(`select public.unblock_member($1)`, [U.asha]))
  assert.deepEqual(await offeringsOf(U.asha, U.bala), [], 'unblocking restores nothing')
  await assert.rejects(send(U.bala, U.asha), /try_later/)
  // Daily limit.
  await q(`insert into public.connection_requests (from_user, to_user, status, responded_at)
           select $1, $2, 'withdrawn', now() from generate_series(1, 20)`, [U.asha, U.chitra])
  await assert.rejects(send(U.asha, U.mona), /daily_limit/)
  await q(`delete from public.connection_requests where from_user = $1 and to_user = $2`, [U.asha, U.chitra])
  await assert.rejects(send(U.asha, U.mona), /cross_community_approval_required/)
})

test('connections made inside a community still open the full profile, as before', async () => {
  const r = await send(U.farooq, U.jaya)
  await respond(U.jaya, r.request_id, true)
  await q(`update public.profiles set bio = 'Jaya bio' where id = $1`, [U.jaya])
  assert.equal((await profileRow(U.farooq, U.jaya))[0].bio, 'Jaya bio', 'fellow member and connection')
  // Even if Jaya leaves the community, the community connection keeps it (unchanged since Phase 0).
  await q(`delete from public.memberships where user_id = $1 and community_id = $2`, [U.jaya, C.a])
  assert.equal((await profileRow(U.farooq, U.jaya))[0].bio, 'Jaya bio')
  await q(`insert into public.memberships (community_id, user_id, discoverable_externally) values ($1, $2, true)`, [C.a, U.jaya])
})

test('same-community requests are unchanged and recorded as such', async () => {
  const r = await send(U.asha, U.jaya)
  assert.equal(r.outcome, 'sent')
  assert.equal((await q(`select scope from public.connection_requests where id = $1`, [r.request_id]))[0].scope, 'community')
  // Farooq (said no to other communities) can still connect with his own neighbours (previous test).
  assert.equal((await send(U.farooq, U.jaya)).outcome, 'already_connected')
})

test('guests: only after saying yes, only to sample people, never real', async () => {
  await consent(U.g1, C.s2, true)
  await assert.rejects(send(U.g1, U.sam), /cross_community_approval_required/)
  await assert.rejects(send(U.g1, U.bala), /not_available/)
  await assert.rejects(send(U.asha, U.g1), /not_available/, 'nobody reaches a guest')
})
