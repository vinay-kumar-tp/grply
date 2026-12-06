// Connection requests, contact sharing and blocking (Phase 3B): the request
// lifecycle, who may change what, abuse limits, contact privacy, blocks, and
// demo isolation. Everything goes through the API-callable functions, the
// same way the app (or anyone with a token) would.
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
  asha: id(1), bala: id(2), chitra: id(3), dev: id(4), esha: id(5), farooq: id(6), gita: id(7), hari: id(8),
  hidden: id(9), // in the community but hidden from people search
  other: id(10), // another real community
  sam: id(11), sara: id(12), // sample people
  g1: id(13), g2: id(14), // guests
}
const C = { real: id(101), other: id(102), demo: id(103) }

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
const q = async (sql, params) => (await db.query(sql, params)).rows
const send = async (from, to, extra = {}) =>
  (await as(from, () => q(`select * from public.send_connection_request($1, $2, $3, $4)`,
    [to, extra.note ?? null, extra.community ?? null, extra.offering ?? null])))[0]
const respond = (who, req, accept) => as(who, () => q(`select public.respond_connection_request($1, $2) as s`, [req, accept]))
const withdraw = (who, req) => as(who, () => q(`select public.withdraw_connection_request($1) as s`, [req]))
const block = (who, other) => as(who, () => q(`select public.block_member($1)`, [other]))
const unblock = (who, other) => as(who, () => q(`select public.unblock_member($1)`, [other]))
const contacts = (who, others) => as(who, () => q(`select user_id, method, value from public.connection_contacts($1)`, [others]))
const status = async (req) => (await q(`select status from public.connection_requests where id = $1`, [req]))[0].status
const share = (who, on) => as(who, () => q(`update public.profile_contacts set share_with_connections = $2 where user_id = $1`, [who, on]))

before(async () => {
  await db.exec(await readFile(path.join(root, 'tests/db/supabase-shim.sql'), 'utf8'))
  const dir = path.join(root, 'supabase/migrations')
  for (const file of (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort()) {
    await db.exec(await readFile(path.join(dir, file), 'utf8'))
  }
  for (const [key, uid] of Object.entries(U)) {
    const guest = key.startsWith('g') && key.length === 2
    await db.query(`insert into auth.users (id, email, raw_user_meta_data, is_anonymous) values ($1, $2, $3, $4)`, [
      uid, guest ? null : `${key}@example.test`, { full_name: `${key[0].toUpperCase()}${key.slice(1)} Test` }, guest,
    ])
  }
  const real = ['asha', 'bala', 'chitra', 'dev', 'esha', 'farooq', 'gita', 'hari', 'hidden']
  await db.exec(`
    insert into public.communities (id, slug, name, invite_code, is_sample) values
      ('${C.real}', 'real', 'Real Residency', 'CONN0001', false),
      ('${C.other}', 'other', 'Other Towers', 'CONN0002', false),
      ('${C.demo}', 'demo', 'Demo Grove', 'CONN0003', true);
    insert into public.memberships (community_id, user_id, role) values
      ${real.map((k, i) => `('${C.real}', '${U[k]}', '${i === 0 ? 'admin' : 'member'}')`).join(',\n      ')},
      ('${C.other}', '${U.other}', 'member'),
      ('${C.demo}', '${U.sam}', 'admin'), ('${C.demo}', '${U.sara}', 'member'),
      ('${C.demo}', '${U.g1}', 'member'), ('${C.demo}', '${U.g2}', 'member');
    update public.profiles set discoverable = false where id = '${U.hidden}';
    insert into public.offerings (id, user_id, kind, label, visibility) values
      ('${id(201)}', '${U.bala}', 'service', 'Maths tutoring', 'community'),
      ('${id(202)}', '${U.bala}', 'skill', 'Secret skill', 'hidden'),
      ('${id(203)}', '${U.chitra}', 'service', 'Home baking', 'community'),
      ('${id(204)}', '${U.sam}', 'service', 'Morning yoga', 'community');
    insert into public.profile_contacts (user_id, method, value) values
      ('${U.bala}', 'whatsapp', '+91 98450 11111'),
      ('${U.chitra}', 'email', 'chitra@example.test'),
      ('${U.dev}', 'phone', '+91 98450 44444'),
      ('${U.g1}', 'whatsapp', '+91 98450 55555');
  `)
})

// --- sending -----------------------------------------------------------------

test('a member sends a request with a note and true context', async () => {
  const r = await send(U.asha, U.bala, { note: '  I saw your maths tutoring, can we talk about classes?  ', offering: id(201) })
  assert.equal(r.outcome, 'sent')
  const [row] = await q(`select * from public.connection_requests where id = $1`, [r.request_id])
  assert.equal(row.status, 'pending')
  assert.equal(row.note, 'I saw your maths tutoring, can we talk about classes?', 'trimmed')
  assert.equal(row.context_community_id, C.real)
  assert.equal(row.context_offering_id, id(201))
  assert.equal(row.is_simulated, false)
  const [ev] = await q(`select is_demo from public.events where name = 'connection.requested' and entity_id = $1`, [r.request_id])
  assert.equal(ev.is_demo, false, 'real activity is a real event')
})

test('context is dropped when it is not true: hidden or someone else\'s offering, a community you don\'t share', async () => {
  const r = await send(U.dev, U.bala, { offering: id(202), community: C.other })
  assert.equal(r.outcome, 'sent')
  const [row] = await q(`select context_community_id, context_offering_id, note from public.connection_requests where id = $1`, [r.request_id])
  assert.equal(row.context_offering_id, null, 'hidden offering never becomes context')
  assert.equal(row.context_community_id, C.real, 'falls back to the shared community')
  assert.equal(row.note, null, 'note is optional')
  const r2 = await send(U.dev, U.chitra, { offering: id(201) })
  assert.equal((await q(`select context_offering_id from public.connection_requests where id = $1`, [r2.request_id]))[0].context_offering_id, null)
})

test('you cannot connect with yourself', async () => {
  await assert.rejects(send(U.asha, U.asha), /self/)
})

test('notes: no contact details, no more than 280 characters', async () => {
  await assert.rejects(send(U.esha, U.bala, { note: 'Call me on 98450 12345' }), /note_contact/)
  await assert.rejects(send(U.esha, U.bala, { note: 'Mail esha@example.com' }), /note_contact/)
  await assert.rejects(send(U.esha, U.bala, { note: 'x'.repeat(281) }), /note_too_long/)
  const r = await send(U.esha, U.bala, { note: '   ' })
  assert.equal(r.outcome, 'sent', 'whitespace-only becomes no note')
  await withdraw(U.esha, r.request_id)
  // The table itself refuses contact details, whatever writes to it.
  await assert.rejects(
    db.query(`insert into public.connection_requests (from_user, to_user, note) values ($1, $2, 'ring 9845012345')`, [U.gita, U.hari]),
    /note_no_contact/,
  )
})

test('duplicates: a second request to the same person returns the first', async () => {
  const again = await send(U.asha, U.bala, { note: 'Hello again' })
  assert.equal(again.outcome, 'already_requested')
  const [{ n }] = await q(`select count(*)::int as n from public.connection_requests where from_user = $1 and to_user = $2`, [U.asha, U.bala])
  assert.equal(n, 1)
})

test('opposite directions: if they already asked you, you are pointed to their request', async () => {
  const mine = (await q(`select id from public.connection_requests where from_user = $1 and to_user = $2`, [U.asha, U.bala]))[0].id
  const back = await send(U.bala, U.asha)
  assert.equal(back.outcome, 'they_requested')
  assert.equal(back.request_id, mine)
  const [{ n }] = await q(
    `select count(*)::int as n from public.connection_requests where least(from_user, to_user) = least($1::uuid, $2::uuid) and greatest(from_user, to_user) = greatest($1::uuid, $2::uuid)`,
    [U.asha, U.bala],
  )
  assert.equal(n, 1, 'never two live requests for one pair')
})

test('a race can never create two live requests: the unique index rejects the loser', async () => {
  await db.exec('begin')
  try {
    await db.query(`insert into public.connection_requests (from_user, to_user) values ($1, $2)`, [U.gita, U.hari])
    await assert.rejects(
      db.query(`insert into public.connection_requests (from_user, to_user) values ($1, $2)`, [U.hari, U.gita]),
      /duplicate key/,
    )
  } finally {
    await db.exec('rollback')
  }
})

test('who you can ask: fellow members who appear in people search only', async () => {
  await assert.rejects(send(U.asha, U.hidden), /not_available/, 'hidden from people search')
  await assert.rejects(send(U.asha, U.other), /not_available/, 'another community')
  await assert.rejects(send(U.asha, U.sam), /not_available/, 'real members never reach sample people')
  await assert.rejects(send(U.asha, U.g1), /not_available/, 'never a guest')
  await assert.rejects(send(U.g1, U.g2), /not_available/, 'guests never reach each other')
  await assert.rejects(send(U.sam, U.asha), /not_available/, 'sample people never reach real members')
  await assert.rejects(as(null, () => q(`select * from public.send_connection_request($1)`, [U.bala])), /permission denied/)
  await assert.rejects(send(U.asha, id(999)), /not_available/, 'unknown id reveals nothing')
})

test('nothing can be written or changed directly', async () => {
  await assert.rejects(
    as(U.asha, () => q(`insert into public.connection_requests (from_user, to_user) values ($1, $2)`, [U.asha, U.chitra])),
    /permission denied/,
  )
  await assert.rejects(
    as(U.bala, () => q(`update public.connection_requests set status = 'accepted' where to_user = $1`, [U.bala])),
    /permission denied/,
  )
  await assert.rejects(as(U.asha, () => q(`delete from public.connection_requests`)), /permission denied/)
  await assert.rejects(as(U.asha, () => q(`insert into public.member_blocks (blocker_id, blocked_id) values ($1, $2)`, [U.asha, U.bala])), /permission denied/)
})

// --- answering -----------------------------------------------------------------

test('only the recipient accepts or declines; only the sender withdraws', async () => {
  const req = (await q(`select id from public.connection_requests where from_user = $1 and to_user = $2`, [U.asha, U.bala]))[0].id
  await assert.rejects(respond(U.asha, req, true), /not_found/, 'sender cannot accept')
  await assert.rejects(respond(U.chitra, req, true), /not_found/, 'a bystander cannot accept')
  await assert.rejects(withdraw(U.bala, req), /not_found/, 'recipient cannot withdraw')
  await assert.rejects(withdraw(U.chitra, req), /not_found/, 'a bystander cannot withdraw')
  assert.equal(await status(req), 'pending')

  const [{ s }] = await respond(U.bala, req, true)
  assert.equal(s, 'accepted')
  await assert.rejects(respond(U.bala, req, false), /not_pending/, 'accepted cannot become declined')
  await assert.rejects(withdraw(U.asha, req), /not_pending/, 'accepted cannot be withdrawn as a request')
  const again = await send(U.bala, U.asha)
  assert.equal(again.outcome, 'already_connected', 'no duplicate connection either way')
})

test('withdrawing a pending request', async () => {
  const r = await send(U.farooq, U.chitra, { note: 'About home baking' })
  const [{ s }] = await withdraw(U.farooq, r.request_id)
  assert.equal(s, 'withdrawn')
  await assert.rejects(respond(U.chitra, r.request_id, true), /not_pending/, 'a withdrawn request cannot be accepted')
  await assert.rejects(withdraw(U.farooq, r.request_id), /not_pending/)
})

test('declining: never silently accepted; no repeat request for 30 days', async () => {
  const r = await send(U.gita, U.chitra, { note: 'Hello' })
  const [{ s }] = await respond(U.chitra, r.request_id, false)
  assert.equal(s, 'declined')
  await assert.rejects(respond(U.chitra, r.request_id, true), /not_pending/, 'a declined request cannot become accepted')
  await assert.rejects(send(U.gita, U.chitra, { note: 'Please?' }), /try_later/)
  // After 30 days they may ask once more.
  await q(`update public.connection_requests set responded_at = now() - interval '31 days', created_at = now() - interval '31 days' where id = $1`, [r.request_id])
  assert.equal((await send(U.gita, U.chitra)).outcome, 'sent')
  // The person who declined can still ask the other way.
})

test('at most three requests to the same person in 30 days, even when withdrawn', async () => {
  for (let i = 0; i < 3; i++) {
    const r = await send(U.hari, U.dev, { note: `Try ${i}` })
    assert.equal(r.outcome, 'sent')
    await withdraw(U.hari, r.request_id)
  }
  await assert.rejects(send(U.hari, U.dev), /try_later/)
})

test('at most twenty new requests a day', async () => {
  // Twenty earlier (withdrawn) requests today, written as the owner.
  await q(`insert into public.connection_requests (from_user, to_user, status, responded_at)
           select $1, $2, 'withdrawn', now() from generate_series(1, 20)`, [U.esha, U.dev])
  await assert.rejects(send(U.esha, U.farooq), /daily_limit/)
  await q(`delete from public.connection_requests where from_user = $1 and to_user = $2 and status = 'withdrawn'`, [U.esha, U.dev])
})

// --- contact privacy ------------------------------------------------------------

test('no contact before acceptance; after acceptance only when the owner shares it', async () => {
  const r = await send(U.esha, U.chitra, { note: 'Baking classes?' })
  assert.deepEqual(await contacts(U.esha, [U.chitra]), [], 'pending: nothing')
  await share(U.chitra, true)
  assert.deepEqual(await contacts(U.esha, [U.chitra]), [], 'pending, even when shared: nothing')
  await respond(U.chitra, r.request_id, true)
  assert.deepEqual(await contacts(U.esha, [U.chitra]), [{ user_id: U.chitra, method: 'email', value: 'chitra@example.test' }])
  assert.deepEqual(await contacts(U.chitra, [U.esha]), [], 'esha has no contact saved')
  assert.deepEqual(await contacts(U.farooq, [U.chitra]), [], 'not connected: nothing')

  await share(U.chitra, false)
  assert.deepEqual(await contacts(U.esha, [U.chitra]), [], 'turning sharing off applies immediately')
  await share(U.chitra, true)
})

test('accepted but not shared stays hidden (bala never chose to share)', async () => {
  assert.deepEqual(await contacts(U.asha, [U.bala]), [])
})

test('the contact table is owner-only, even for connections, and never reachable directly', async () => {
  assert.deepEqual(await as(U.esha, () => q(`select * from public.profile_contacts where user_id = $1`, [U.chitra])), [])
  assert.equal((await as(U.chitra, () => q(`select * from public.profile_contacts`))).length, 1, 'only her own')
  await assert.rejects(as(null, () => q(`select * from public.profile_contacts`)), /permission denied/)
  await assert.rejects(as(null, () => q(`select * from public.connection_contacts($1)`, [[U.chitra]])), /permission denied/)
  // Nobody can switch on someone else's sharing.
  const res = await as(U.esha, () => db.query(`update public.profile_contacts set share_with_connections = true where user_id = $1`, [U.bala]))
  assert.equal(res.affectedRows, 0)
})

test('contact details never appear in requests, profiles or people search', async () => {
  const leaks = async (who, sql, params = []) => JSON.stringify(await as(who, () => q(sql, params)))
  for (const text of [
    await leaks(U.esha, `select * from public.connection_requests`),
    await leaks(U.esha, `select * from public.profiles`),
    await leaks(U.esha, `select * from public.search_people(array['chitra', 'baking'])`),
  ]) {
    assert.ok(!text.includes('chitra@example.test') && !text.includes('98450'), 'no contact values')
  }
})

// --- blocking -------------------------------------------------------------------------

test('blocking ends a connection and contact access both ways, and stops new requests both ways', async () => {
  await block(U.chitra, U.esha)
  const row = (await q(`select status from public.connection_requests where least(from_user, to_user) = least($1::uuid, $2::uuid) and greatest(from_user, to_user) = greatest($1::uuid, $2::uuid) order by created_at desc limit 1`, [U.chitra, U.esha]))[0]
  assert.equal(row.status, 'withdrawn', 'connection ended')
  assert.deepEqual(await contacts(U.esha, [U.chitra]), [])
  await assert.rejects(send(U.esha, U.chitra), /not_available/, 'blocked person cannot ask')
  await assert.rejects(send(U.chitra, U.esha), /not_available/, 'blocker cannot ask either while blocking')
})

test('a block is invisible to the blocked person, and only the blocker sees it', async () => {
  assert.deepEqual(await as(U.esha, () => q(`select * from public.member_blocks`)), [])
  assert.equal((await as(U.chitra, () => q(`select * from public.member_blocks`))).length, 1)
  // "Unblocking" someone who blocked you does nothing.
  await as(U.esha, () => q(`select public.unblock_member($1)`, [U.chitra]))
  assert.equal((await q(`select count(*)::int as n from public.member_blocks where blocker_id = $1`, [U.chitra]))[0].n, 1)
})

test('blocking cancels pending requests in both directions', async () => {
  const theirs = await send(U.farooq, U.dev, { note: 'Hi' })
  await block(U.dev, U.farooq)
  assert.equal(await status(theirs.request_id), 'declined', 'their request to me: declined')
  await unblock(U.dev, U.farooq)
  const mine = await send(U.dev, U.gita)
  await block(U.dev, U.gita)
  assert.equal(await status(mine.request_id), 'withdrawn', 'my request to them: withdrawn')
  await unblock(U.dev, U.gita)
})

test('unblocking restores nothing: no connection, no contact, until a new request is accepted', async () => {
  // Chitra blocked Esha while they were connected and Chitra was sharing.
  await unblock(U.chitra, U.esha)
  assert.equal((await q(`select count(*)::int as n from public.connection_requests
    where status = 'accepted' and $1 in (from_user, to_user) and $2 in (from_user, to_user)`, [U.chitra, U.esha]))[0].n, 0,
  'the old connection stays ended')
  assert.deepEqual(await contacts(U.esha, [U.chitra]), [], 'no contact after unblocking')
  assert.deepEqual(await as(U.esha, () => q(`select * from public.profile_contacts where user_id = $1`, [U.chitra])), [])

  const r = await send(U.esha, U.chitra)
  assert.equal(r.outcome, 'sent', 'they may ask again')
  assert.deepEqual(await contacts(U.esha, [U.chitra]), [], 'still nothing while pending')
  await respond(U.chitra, r.request_id, true)
  assert.equal((await contacts(U.esha, [U.chitra]))[0].value, 'chitra@example.test', 'only a new, accepted request brings it back')
})

test('a block wins even if an accepted record is left behind', async () => {
  // Esha and Chitra are connected again (previous test) and Chitra shares.
  // Write a block directly, as the owner, without ending the connection, to
  // prove the contact check itself refuses blocked pairs.
  await q(`insert into public.member_blocks (blocker_id, blocked_id) values ($1, $2)`, [U.chitra, U.esha])
  const [{ n }] = await q(`select count(*)::int as n from public.connection_requests
    where status = 'accepted' and $1 in (from_user, to_user) and $2 in (from_user, to_user)`, [U.chitra, U.esha])
  assert.equal(n, 1, 'the accepted record is still there')
  assert.deepEqual(await contacts(U.esha, [U.chitra]), [], 'blocked by Chitra: Esha gets nothing')
  assert.deepEqual(await contacts(U.chitra, [U.esha]), [], 'and the blocker gets nothing either')
  await q(`delete from public.member_blocks where blocker_id = $1 and blocked_id = $2`, [U.chitra, U.esha])
  assert.equal((await contacts(U.esha, [U.chitra])).length, 1, 'control: without the block the same lookup succeeds')
})

test('sharing off, then on, takes effect on the very next call, in one session', async () => {
  await as(U.esha, async () => {
    const lookup = async () => (await q(`select value from public.connection_contacts($1)`, [[U.chitra]])).length
    assert.equal(await lookup(), 1)
    // Chitra switches it off between two calls in Esha's same session.
    await db.exec('reset role')
    await share(U.chitra, false)
    await db.exec('set role authenticated')
    await q(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub: U.esha, role: 'authenticated' })])
    assert.equal(await lookup(), 0)
  })
  await share(U.chitra, true)
})

test('no way around the rules: other people\'s rows, columns and helpers', async () => {
  // Nobody can create, change or share someone else's contact.
  await assert.rejects(
    as(U.esha, () => q(`insert into public.profile_contacts (user_id, method, value, share_with_connections) values ($1, 'phone', '+91 98450 00001', true)`, [U.dev])),
    /row-level security|duplicate key|permission denied/,
  )
  for (const sql of [
    `update public.profile_contacts set share_with_connections = true where user_id = '${U.bala}'`,
    `update public.profile_contacts set value = 'x@example.test' where user_id = '${U.chitra}'`,
    `delete from public.profile_contacts where user_id = '${U.chitra}'`,
  ]) {
    const res = await as(U.esha, () => db.query(sql))
    assert.equal(res.affectedRows, 0, sql)
  }
  await assert.rejects(as(U.esha, () => q(`update public.profile_contacts set user_id = $1 where user_id = $1`, [U.esha])), /permission denied/)
  // Blocks can't be written, removed or read for others.
  await assert.rejects(as(U.esha, () => q(`delete from public.member_blocks`)), /permission denied/)
  // A connection can't be faked: requests are read-only to users.
  await assert.rejects(
    as(U.esha, () => q(`update public.connection_requests set status = 'accepted' where to_user = $1`, [U.esha])),
    /permission denied/,
  )
  // Oversized lists are cut to 100 people; unknown ids return nothing.
  assert.deepEqual(await contacts(U.esha, Array(500).fill(id(999))), [])
})

test('blocking strangers or yourself is refused', async () => {
  await assert.rejects(block(U.asha, U.asha), /self/)
  await assert.rejects(block(U.asha, U.other), /not_found/, 'cannot probe people outside your communities')
})

// --- demo -------------------------------------------------------------------------------

test('guests can connect with sample people; simulated responses are marked and never real', async () => {
  const r = await send(U.g1, U.sam, { note: 'Yoga timings?' })
  assert.equal(r.outcome, 'sent')
  await assert.rejects(as(U.asha, () => q(`select public.demo_sample_connection_response($1, true)`, [r.request_id])), /only for guests/)
  await assert.rejects(as(U.g2, () => q(`select public.demo_sample_connection_response($1, true)`, [r.request_id])), /not_pending/, 'another guest cannot answer it')
  const [{ s }] = await as(U.g1, () => q(`select public.demo_sample_connection_response($1, true) as s`, [r.request_id]))
  assert.equal(s, 'accepted')
  const [row] = await q(`select is_simulated from public.connection_requests where id = $1`, [r.request_id])
  assert.equal(row.is_simulated, true)
  assert.deepEqual(await contacts(U.g1, [U.sam]), [], 'sample people have no contact details')
  const events = await q(`select name, is_demo from public.events where entity_id = $1`, [r.request_id])
  assert.ok(events.length >= 2 && events.every((e) => e.is_demo), 'demo events never count as real')
})

test('a simulated incoming request for guests, one at a time; guests\' contacts never reach anyone', async () => {
  const first = (await as(U.g1, () => q(`select public.demo_sample_connection_request() as id`)))[0].id
  assert.ok(first)
  const [row] = await q(`select from_user, to_user, is_simulated, note from public.connection_requests where id = $1`, [first])
  assert.equal(row.from_user, U.sara, 'the next sample neighbour not yet connected')
  assert.equal(row.to_user, U.g1)
  assert.equal(row.is_simulated, true)
  assert.ok(!/\d{10}|@/.test(row.note))
  assert.equal((await as(U.g1, () => q(`select public.demo_sample_connection_request() as id`)))[0].id, null, 'one pending at a time')
  await respond(U.g1, first, true)
  await assert.rejects(as(U.asha, () => q(`select public.demo_sample_connection_request()`)), /only for guests/)
  // A guest is only ever connected to sample people, never to a real member.
  const [{ n }] = await q(`select count(*)::int as n from public.connection_requests c
    join public.memberships m on m.community_id = $2 and m.user_id in (c.from_user, c.to_user)
    where $1 in (c.from_user, c.to_user)`, [U.g1, C.real])
  assert.equal(n, 0)
})

test('real metrics exclude demo activity', async () => {
  const [{ n }] = await q(`select count(*)::int as n from public.connection_requests c
    join public.memberships m on m.user_id = c.to_user join public.communities k on k.id = m.community_id
    where k.is_sample and not c.is_simulated and c.status = 'accepted'`)
  assert.equal(n, 0, 'every accepted demo connection is marked simulated')
})
