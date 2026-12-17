// Phase 5B remediation: report anonymity (coarse times, time-free ordering),
// the admin list of hidden content, and what removing a member does to
// connections, contact sharing and cross-community discovery.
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
  adm: id(1), // admin of R
  x: id(2), // member of R, O and P; removed from R (and later P)
  f1: id(3), // R: accepted connection with x
  f2: id(4), // R: x asked them, pending
  f3: id(5), // R: they asked x, pending
  both: id(6), // R and O: connected to x, made in O
  r9: id(7), // R, shows an offering to other communities
  rep1: id(8), rep2: id(9), rep3: id(10), // R members who report
  o1: id(21), oAdm: id(22), z: id(23), // O
  q1: id(31), q2: id(32), // Q, show offerings to other communities
  p1: id(41), pAdm: id(42), // P
  sAdm: id(51), // sample community admin
}
const C = { r: id(101), o: id(102), q: id(103), p: id(104), s: id(105) }
const R = { a: id(201), b: id(202), c: id(203), hidden: id(204), parent: id(205), o: id(206) }
const P = { hidden: id(301), onHidden: id(302), visible: id(303) }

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
const report = (who, type, target, reason = 'spam', details = null) =>
  as(who, () => q(`select public.report_content($1, $2, $3, $4)`, [type, target, reason, details]))
const reportsFor = (who, community = C.r, open = true) =>
  as(who, () => q(`select * from public.community_reports($1, $2)`, [community, open]))
const hiddenFor = (who, community = C.r) => as(who, () => q(`select * from public.community_hidden_content($1)`, [community]))
const hide = (who, type, target, hidden = true) => as(who, () => q(`select public.set_content_hidden($1, $2, $3)`, [type, target, hidden]))
const send = async (from, to) => (await as(from, () => q(`select * from public.send_connection_request($1)`, [to])))[0]
const respond = (who, req, accept = true) => as(who, () => q(`select public.respond_connection_request($1, $2)`, [req, accept]))
const connect = async (from, to) => {
  const { request_id } = await send(from, to)
  await respond(to, request_id)
  return request_id
}
const contacts = async (who, others) => (await as(who, () => q(`select value from public.connection_contacts($1)`, [others]))).map((r) => r.value)
const found = async (who, term) => (await asTrusted(who, () => q(`select user_id from public.search_people_external($1)`, [[term]]))).map((r) => r.user_id)
const status = async (reqId) => (await q(`select status from public.connection_requests where id = $1`, [reqId]))[0].status
const removeMember = (admin, community, user) => as(admin, () => q(`select public.remove_member($1, $2)`, [community, user]))
const conn = {}

before(async () => {
  await db.exec(await readFile(path.join(root, 'tests/db/supabase-shim.sql'), 'utf8'))
  const dir = path.join(root, 'supabase/migrations')
  for (const file of (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort()) {
    await db.exec(await readFile(path.join(dir, file), 'utf8'))
  }
  for (const [key, uid] of Object.entries(U)) {
    await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)`, [
      uid, `${key}@example.test`, { full_name: `${key.toUpperCase()} Test` },
    ])
  }
  await db.exec(`
    insert into public.communities (id, slug, name, invite_code, discovery_policy, is_sample) values
      ('${C.r}', 'safe-r', 'Removal Real', 'SAFER001', 'opted_in', false),
      ('${C.o}', 'safe-o', 'Other Real', 'SAFEO001', 'opted_in', false),
      ('${C.q}', 'safe-q', 'Quarter Real', 'SAFEQ001', 'opted_in', false),
      ('${C.p}', 'safe-p', 'Park Real', 'SAFEP001', 'opted_in', false),
      ('${C.s}', 'safe-s', 'Sample Place', 'SAFES001', 'opted_in', true);
    insert into public.memberships (community_id, user_id, role, discoverable_externally) values
      ('${C.r}', '${U.adm}', 'admin', false), ('${C.r}', '${U.x}', 'member', false), ('${C.r}', '${U.f1}', 'member', false),
      ('${C.r}', '${U.f2}', 'member', false), ('${C.r}', '${U.f3}', 'member', false), ('${C.r}', '${U.both}', 'member', false),
      ('${C.r}', '${U.r9}', 'member', true), ('${C.r}', '${U.rep1}', 'member', false), ('${C.r}', '${U.rep2}', 'member', false),
      ('${C.r}', '${U.rep3}', 'member', false),
      ('${C.o}', '${U.x}', 'member', true), ('${C.o}', '${U.both}', 'member', false), ('${C.o}', '${U.o1}', 'member', false),
      ('${C.o}', '${U.oAdm}', 'admin', false), ('${C.o}', '${U.z}', 'member', false),
      ('${C.q}', '${U.q1}', 'member', true), ('${C.q}', '${U.q2}', 'member', true),
      ('${C.p}', '${U.x}', 'member', true), ('${C.p}', '${U.p1}', 'member', true), ('${C.p}', '${U.pAdm}', 'admin', false),
      ('${C.s}', '${U.sAdm}', 'admin', false);
    insert into public.offerings (user_id, kind, label, visibility) values
      ('${U.x}', 'service', 'Tabla lessons', 'external'),
      ('${U.r9}', 'service', 'Tabla repair', 'external'),
      ('${U.q1}', 'service', 'Tabla tuning', 'external'),
      ('${U.q2}', 'service', 'Tabla covers', 'external'),
      ('${U.p1}', 'service', 'Tabla making', 'external');
    insert into public.profile_contacts (user_id, method, value, share_with_connections) values
      ('${U.x}', 'whatsapp', '+91 98450 11111', true),
      ('${U.f1}', 'whatsapp', '+91 98450 22222', true),
      ('${U.both}', 'whatsapp', '+91 98450 33333', true),
      ('${U.o1}', 'whatsapp', '+91 98450 44444', true),
      ('${U.q1}', 'whatsapp', '+91 98450 55555', true);
    insert into public.requests (id, community_id, author_id, title, body, category_slug) values
      ('${R.a}', '${C.r}', '${U.f1}', 'Need an electrician for the clubhouse', null, 'home-repair'),
      ('${R.b}', '${C.r}', '${U.f2}', 'Anyone selling a used cycle?', null, 'other'),
      ('${R.c}', '${C.r}', '${U.f3}', 'Good tiffin service near Gate 2', null, 'other'),
      ('${R.hidden}', '${C.r}', '${U.f2}', 'Selling followers, DM me', '${'Long unreported spam body. '.repeat(12)}', 'other'),
      ('${R.parent}', '${C.r}', '${U.f1}', 'Plumber for a leaking tap', null, 'home-repair'),
      ('${R.o}', '${C.o}', '${U.o1}', 'Other community request', null, 'other');
    insert into public.replies (id, request_id, author_id, kind, body) values
      ('${P.hidden}', '${R.parent}', '${U.f3}', 'answer', '${'Rude reply that nobody reported. '.repeat(10)}'),
      ('${P.onHidden}', '${R.hidden}', '${U.f3}', 'answer', 'A reply under the hidden request'),
      ('${P.visible}', '${R.parent}', '${U.rep1}', 'answer', 'Call the plumber from Block C');
  `)
})

// --- reports: coarse times and time-free ordering ----------------------------------

test('admins get coarse India-time labels for reports, never a timestamp', async () => {
  await report(U.rep1, 'request', R.a)
  await report(U.rep2, 'request', R.b, 'scam')
  await report(U.rep3, 'request', R.c, 'inappropriate')
  await report(U.rep1, 'request', R.b, 'scam')
  await q(`update public.reports set created_at = now() - interval '1 day' where target_id = $1`, [R.b])
  await q(`update public.reports set created_at = now() - interval '3 days' where target_id = $1`, [R.c])
  await report(U.rep2, 'profile', U.f1, 'harassment')
  await q(`update public.reports set created_at = now() - interval '30 days' where target_id = $1`, [U.f1])

  const rows = await reportsFor(U.adm)
  const cols = Object.keys(rows[0])
  for (const forbidden of ['created_at', 'resolved_at', 'reporter_id', 'resolved_by']) assert.ok(!cols.includes(forbidden), forbidden)
  for (const row of rows) {
    for (const [k, v] of Object.entries(row)) assert.ok(!(v instanceof Date), `${k} is a timestamp`)
  }
  const label = (target) => [...new Set(rows.filter((r) => r.target_id === target).map((r) => r.reported_when))]
  assert.deepEqual(label(R.a), ['Today'])
  assert.deepEqual(label(R.b), ['Yesterday'])
  assert.deepEqual(label(R.c), ['This week'])
  assert.deepEqual(label(U.f1), ['Earlier'])
  assert.ok(rows.every((r) => r.closed_when === null))

  const [one] = rows.filter((r) => r.target_id === R.c)
  await as(U.adm, () => q(`select public.resolve_report($1)`, [one.report_id]))
  const closed = await reportsFor(U.adm, C.r, false)
  assert.equal(closed.find((r) => r.report_id === one.report_id).closed_when, 'Today')
})

test('report order never follows when reports were sent', async () => {
  const before = (await reportsFor(U.adm)).map((r) => r.report_id)
  assert.ok(before.length >= 4)
  // Most-reported first.
  const counts = (await reportsFor(U.adm)).map((r) => r.open_reports_on_target)
  assert.deepEqual(counts, [...counts].sort((a, b) => b - a))
  // Reverse and scramble every submission time: the list doesn't move.
  await q(`update public.reports set created_at = now() - (random() * interval '20 days') where community_id = $1`, [C.r])
  assert.deepEqual((await reportsFor(U.adm)).map((r) => r.report_id), before)
  await q(`update public.reports set created_at = now() where community_id = $1`, [C.r])
  assert.deepEqual((await reportsFor(U.adm)).map((r) => r.report_id), before)
})

// --- hidden content: the admin list --------------------------------------------------

test('admins can list everything hidden in their community, in full, even unreported', async () => {
  await hide(U.adm, 'request', R.hidden)
  await hide(U.adm, 'reply', P.hidden)
  const rows = await hiddenFor(U.adm)
  const req = rows.find((r) => r.content_id === R.hidden)
  assert.equal(req.content_type, 'request')
  assert.equal(req.request_title, 'Selling followers, DM me')
  assert.equal(req.body.length, 'Long unreported spam body. '.repeat(12).length, 'full text, not an excerpt')
  assert.equal(req.author_name, 'F2 Test')
  const rep = rows.find((r) => r.content_id === P.hidden)
  assert.equal(rep.content_type, 'reply')
  assert.equal(rep.request_id, R.parent, 'with its request for context')
  assert.equal(rep.request_title, 'Plumber for a leaking tap')
  assert.equal(rep.request_hidden, false)
  assert.ok(rep.body.length > 160)
  assert.equal(rep.reply_kind, 'answer')
  assert.ok(!rows.some((r) => r.content_id === P.onHidden), 'a visible reply under a hidden request is not itself hidden')
  assert.ok(!rows.some((r) => r.content_id === P.visible))
})

test('nobody else can list hidden content: members, authors, other admins, sample admins, signed-out', async () => {
  for (const who of [U.rep1, U.f2, U.f3, U.oAdm, U.sAdm]) assert.deepEqual(await hiddenFor(who), [], who)
  assert.deepEqual(await hiddenFor(U.oAdm, C.o), [], 'nothing from R leaks into O')
  await assert.rejects(as(null, () => q(`select * from public.community_hidden_content($1)`, [C.r])), /permission denied/)
})

test('a hidden reply stays out of the thread for everyone but its author, admins included; no votes', async () => {
  for (const who of [U.adm, U.rep1, U.f1]) {
    const ids = (await as(who, () => q(`select id from public.replies where request_id = $1`, [R.parent]))).map((r) => r.id)
    assert.ok(!ids.includes(P.hidden), who)
    assert.ok(ids.includes(P.visible))
  }
  assert.equal((await as(U.f3, () => q(`select id from public.replies where id = $1`, [P.hidden]))).length, 1, 'its author')
  await assert.rejects(as(U.rep1, () => q(`insert into public.helpful_votes (reply_id, user_id) values ($1, $2)`, [P.hidden, U.rep1])), /row-level security/)
  assert.equal((await as(U.f1, () => q(`select id from public.requests where id = $1`, [R.hidden]))).length, 0, 'hidden request: not for other members')
  assert.equal((await as(U.adm, () => q(`select id from public.requests where id = $1`, [R.hidden]))).length, 1, 'admins can open it from the list')
})

test('unhiding from the list puts content back and is logged', async () => {
  await hide(U.adm, 'reply', P.hidden, false)
  const rows = await hiddenFor(U.adm)
  assert.ok(!rows.some((r) => r.content_id === P.hidden))
  assert.ok(rows.some((r) => r.content_id === R.hidden))
  assert.ok((await as(U.rep1, () => q(`select id from public.replies where id = $1`, [P.hidden]))).length === 1)
  const log = await as(U.adm, () => q(`select action from public.community_moderation_log($1)`, [C.r]))
  assert.equal(log[0].action, 'unhide_reply', 'newest first')
  // Hidden again under a hidden request: listed, flagged as such.
  await hide(U.adm, 'reply', P.onHidden)
  assert.equal((await hiddenFor(U.adm)).find((r) => r.content_id === P.onHidden).request_hidden, true)
})

// --- removal: connections, contacts and requests -----------------------------------

test('setup: x is connected and has requests both ways, in and outside R', async () => {
  conn.f1 = await connect(U.x, U.f1)
  conn.f2 = (await send(U.x, U.f2)).request_id
  conn.f3 = (await send(U.f3, U.x)).request_id
  conn.both = await connect(U.both, U.x)
  conn.o1 = await connect(U.x, U.o1)
  conn.q1 = (await q(
    `insert into public.connection_requests (from_user, to_user, status, responded_at, scope)
     values ($1, $2, 'accepted', now(), 'cross_community') returning id`,
    [U.x, U.q1],
  ))[0].id // historical cross-community connection
  assert.deepEqual(await contacts(U.x, [U.f1]), ['+91 98450 22222'])
  assert.deepEqual(await contacts(U.f1, [U.x]), ['+91 98450 11111'])
  assert.equal(await status(conn.f2), 'pending')
})

test('removal ends connections and cancels pending requests with R members, both ways, at once', async () => {
  await removeMember(U.adm, C.r, U.x)
  for (const key of ['f1', 'f2', 'f3', 'both']) assert.equal(await status(conn[key]), 'withdrawn', key)
  // Contact sharing stops immediately, both directions.
  assert.deepEqual(await contacts(U.x, [U.f1, U.both]), [])
  assert.deepEqual(await contacts(U.f1, [U.x]), [])
  assert.deepEqual(await contacts(U.both, [U.x]), [], 'even someone they also know from another community')
  // Cancelled requests can't be accepted afterwards.
  await assert.rejects(respond(U.f2, conn.f2), /not_pending/)
  await assert.rejects(respond(U.x, conn.f3), /not_pending/)
  // Connections outside R are untouched.
  assert.equal(await status(conn.o1), 'accepted')
  assert.equal(await status(conn.q1), 'accepted')
  assert.deepEqual((await contacts(U.x, [U.o1, U.q1])).sort(), ['+91 98450 44444', '+91 98450 55555'])
})

test('the removal and the ended connections are both in the moderation audit', async () => {
  const actions = (await as(U.adm, () => q(`select action from public.community_moderation_log($1)`, [C.r]))).map((r) => r.action)
  assert.deepEqual(actions.slice(0, 2), ['end_connections', 'remove_member'])
  const raw = await q(`select target_id, actor_id from public.moderation_actions where action = 'end_connections'`)
  assert.deepEqual(raw, [{ target_id: U.x, actor_id: U.adm }])
  assert.deepEqual(await as(U.oAdm, () => q(`select * from public.community_moderation_log($1)`, [C.r])), [])
})

// --- removal: no back door through other communities ---------------------------------

test('across communities, the removed member and R\'s members can\'t find each other', async () => {
  assert.ok(!(await found(U.x, 'tabla')).includes(U.r9), 'x does not find an R member')
  assert.ok(!(await found(U.r9, 'tabla')).includes(U.x), 'an R member does not find x')
  // Unrelated cross-community discovery is unaffected.
  assert.ok((await found(U.x, 'tabla')).includes(U.q1))
  assert.ok((await found(U.q1, 'tabla')).includes(U.x))
  assert.ok((await found(U.r9, 'tabla')).includes(U.q1))
  await assert.rejects(
    as(U.x, () => q(`select user_id from public.search_people_external($1)`, [['tabla']])),
    /permission denied/,
  )
})

test('no connection request either way, by any route, including through a shared community', async () => {
  await assert.rejects(send(U.x, U.r9), /not_available/, 'across communities')
  await assert.rejects(send(U.r9, U.x), /not_available/, 'the other way')
  await assert.rejects(send(U.x, U.both), /not_available/, 'through O, which they share')
  await assert.rejects(send(U.both, U.x), /not_available/)
  await assert.rejects(send(U.x, U.f1), /not_available/)
  // The same answer as for anyone unavailable: nothing reveals the removal.
  await assert.rejects(send(U.x, U.q2), /cross_community_approval_required/, 'cross-community requests await Phase C/F')
  assert.equal((await send(U.o1, U.z)).outcome, 'sent', 'other members of O are unaffected')
})

test('a request sent before the other person joined R can\'t be accepted once they do', async () => {
  const { request_id } = await send(U.x, U.z) // both in O; z not in R yet
  await q(`insert into public.memberships (community_id, user_id) values ($1, $2)`, [C.r, U.z])
  await assert.rejects(respond(U.z, request_id), /not_pending/)
  await assert.rejects(respond(U.z, request_id, false), /not_pending/)
  assert.equal(await status(request_id), 'withdrawn')
  await q(`delete from public.memberships where community_id = $1 and user_id = $2`, [C.r, U.z])
})

test('a later community join ends an existing connection to a member removed from that community', async () => {
  assert.equal(await status(conn.o1), 'accepted')
  assert.deepEqual(await contacts(U.x, [U.o1]), ['+91 98450 44444'])

  await as(U.o1, () => q(`select public.join_community('SAFER001')`))

  assert.equal(await status(conn.o1), 'withdrawn')
  assert.deepEqual(await contacts(U.x, [U.o1]), [])
  assert.deepEqual(await contacts(U.o1, [U.x]), [])
  await assert.rejects(send(U.x, U.o1), /not_available/)
  await asTrusted(null, () =>
    q(`delete from public.memberships where community_id = $1 and user_id = $2`, [C.r, U.o1]),
  )
})

test('removed members cannot rejoin by RPC or direct membership write; reinstatement is team-only', async () => {
  await assert.rejects(
    as(U.x, () => q(`select public.join_community('SAFER001')`)),
    /can't join this community/,
  )
  await assert.rejects(
    as(U.x, () => q(`select public.join_community('SAFEQ001')`)).then(() =>
      as(U.x, () => q(`insert into public.memberships (community_id, user_id) values ($1, $2)`, [C.r, U.x])),
    ),
    /can't join this community|permission denied/,
  )
  await assert.rejects(
    as(U.x, () => q(`select private.reinstate_member($1, $2)`, [C.r, U.x])),
    /permission denied/,
  )
  assert.equal((await as(U.x, () => q(`select public.join_community('SAFEQ001') as c`)))[0].c, C.q)
  await assert.rejects(send(U.x, U.r9), /not_available/)
  await asTrusted(null, () =>
    q(`delete from public.memberships where community_id = $1 and user_id = $2`, [C.q, U.x]),
  )
})

// --- several removals and reinstatement -----------------------------------------------

test('a second removal adds its own barrier; reinstatement lifts only that community\'s', async () => {
  await removeMember(U.pAdm, C.p, U.x)
  assert.ok(!(await found(U.x, 'tabla')).includes(U.p1), 'P members now out of reach too')
  assert.ok(!(await found(U.p1, 'tabla')).includes(U.x))
  // x is still in O (opted in), so cross-community search still works for x.
  assert.ok((await found(U.x, 'tabla')).includes(U.q1))

  assert.equal((await q(`select private.reinstate_member($1, $2) as ok`, [C.r, U.x]))[0].ok, true)
  assert.deepEqual(await contacts(U.x, [U.f1, U.both]), [], 'team reinstatement does not restore ended contacts')
  assert.ok((await found(U.x, 'tabla')).includes(U.r9), 'R barrier lifted')
  assert.ok((await found(U.r9, 'tabla')).includes(U.x))
  assert.ok(!(await found(U.x, 'tabla')).includes(U.p1), 'P barrier still stands')
  await assert.rejects(send(U.x, U.p1), /not_available/)
})

test('reinstatement restores nothing; fresh requests follow the normal rules', async () => {
  for (const key of ['f1', 'f2', 'f3', 'both']) assert.equal(await status(conn[key]), 'withdrawn', key)
  assert.deepEqual(await contacts(U.x, [U.f1, U.both]), [])
  assert.deepEqual(await contacts(U.f1, [U.x]), [])
  assert.equal((await as(U.x, () => q(`select public.join_community('SAFER001') as c`)))[0].c, C.r)
  // No cooldown from the system-ended connection: a new request is sent and must be accepted again.
  const again = await send(U.x, U.both)
  assert.equal(again.outcome, 'sent')
  assert.deepEqual(await contacts(U.x, [U.both]), [], 'nothing until they accept')
  await respond(U.both, again.request_id)
  assert.deepEqual(await contacts(U.x, [U.both]), ['+91 98450 33333'])
  assert.equal((await send(U.r9, U.x)).outcome, 'sent', 'the fresh request is now local to R')
  assert.equal((await send(U.x, U.f1)).outcome, 'sent')
})
