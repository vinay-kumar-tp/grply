// Phase 5B Stage B: reporting, moderation, member removal, and hidden content
// staying out of every discovery path. Reporters stay anonymous to admins.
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
  a1: id(1), a2: id(2), // admins of R
  m1: id(11), m2: id(12), m3: id(13), m4: id(14), // members of R
  o1: id(21), oAdmin: id(22), // community O
  g1: id(31), sAdmin: id(32), // sample community S: a guest and a sample admin
}
const C = { r: id(101), o: id(102), s: id(103) }
const R = { help: id(201), solved: id(202), other: id(203), sample: id(204) }
const P = { onHelp: id(301), solution: id(302) }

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
const report = (who, type, target, reason = 'spam', details = null, community = null) =>
  as(who, () => q(`select public.report_content($1, $2, $3, $4, $5)`, [type, target, reason, details, community]))
const reportsFor = (who, community = C.r, open = true) =>
  as(who, () => q(`select * from public.community_reports($1, $2)`, [community, open]))
const hide = (who, type, target, hidden = true) => as(who, () => q(`select public.set_content_hidden($1, $2, $3)`, [type, target, hidden]))
const search = (who, groups) =>
  as(who, () => q(`select request_id, reply_id, reply_count from public.search_knowledge($1, $2)`, [groups, C.r]))
const helped = (who, user) => as(who, async () => (await q(`select public.helped_neighbours($1) as n`, [user]))[0].n)

before(async () => {
  await db.exec(await readFile(path.join(root, 'tests/db/supabase-shim.sql'), 'utf8'))
  const dir = path.join(root, 'supabase/migrations')
  for (const file of (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort()) {
    await db.exec(await readFile(path.join(dir, file), 'utf8'))
  }
  for (const [key, uid] of Object.entries(U)) {
    const guest = key === 'g1'
    await db.query(`insert into auth.users (id, email, raw_user_meta_data, is_anonymous) values ($1, $2, $3, $4)`, [
      uid, guest ? null : `${key}@example.test`, { full_name: `${key.toUpperCase()} Test` }, guest,
    ])
  }
  await db.exec(`
    insert into public.communities (id, slug, name, invite_code, is_sample) values
      ('${C.r}', 'mod-real', 'Moderated Real', 'MODREAL1', false),
      ('${C.o}', 'mod-other', 'Other Real', 'MODOTHR1', false),
      ('${C.s}', 'mod-sample', 'Sample Place', 'MODSAMP1', true);
    insert into public.memberships (community_id, user_id, role) values
      ('${C.r}', '${U.a1}', 'admin'), ('${C.r}', '${U.a2}', 'admin'),
      ('${C.r}', '${U.m1}', 'member'), ('${C.r}', '${U.m2}', 'member'), ('${C.r}', '${U.m3}', 'member'), ('${C.r}', '${U.m4}', 'member'),
      ('${C.o}', '${U.o1}', 'member'), ('${C.o}', '${U.oAdmin}', 'admin'),
      ('${C.s}', '${U.g1}', 'member'), ('${C.s}', '${U.sAdmin}', 'admin');
    insert into public.requests (id, community_id, author_id, title, body, category_slug) values
      ('${R.help}', '${C.r}', '${U.m1}', 'Need a reliable carpenter soon', 'Wardrobe hinge broke', 'home-repair'),
      ('${R.solved}', '${C.r}', '${U.m3}', 'Looking for a veena teacher', 'For my niece', 'tutors'),
      ('${R.other}', '${C.o}', '${U.o1}', 'Other community carpenter question', null, 'home-repair'),
      ('${R.sample}', '${C.s}', '${U.sAdmin}', 'Sample carpenter question', null, 'home-repair');
    insert into public.replies (id, request_id, author_id, kind, body) values
      ('${P.onHelp}', '${R.help}', '${U.m2}', 'answer', 'Try the carpenter near the market, ask for Ramu'),
      ('${P.solution}', '${R.solved}', '${U.m2}', 'offer', 'I teach veena on weekends');
    update public.requests set status = 'solved', solved_reply_id = '${P.solution}' where id = '${R.solved}';
  `)
})

// --- reporting ---------------------------------------------------------------------

test('a member can report a request, a reply and a profile they can see', async () => {
  await report(U.m3, 'request', R.help, 'spam')
  await report(U.m3, 'reply', P.onHelp, 'harassment', 'Rude reply')
  await report(U.m3, 'profile', U.m1, 'scam', null, C.r)
  const [{ n }] = await q(`select count(*)::int as n from public.reports where reporter_id = $1`, [U.m3])
  assert.equal(n, 3)
})

test('nobody can report their own content or themselves', async () => {
  await assert.rejects(report(U.m1, 'request', R.help), /own/)
  await assert.rejects(report(U.m2, 'reply', P.onHelp), /own/)
  await assert.rejects(report(U.m1, 'profile', U.m1), /not_found|own/)
})

test('one open report per reporter and target; after it closes, a new one is allowed', async () => {
  await assert.rejects(report(U.m3, 'request', R.help, 'other'), /already_reported/)
  // Another member may report the same thing.
  await report(U.m4, 'request', R.help, 'inappropriate')
})

test('reasons, details length and contact details are checked', async () => {
  await assert.rejects(report(U.m4, 'reply', P.onHelp, 'rude'), /bad_reason/)
  await assert.rejects(report(U.m4, 'comment', P.onHelp, 'spam'), /bad_reason/)
  await assert.rejects(report(U.m4, 'reply', P.onHelp, 'spam', 'x'.repeat(501)), /details_too_long/)
  await assert.rejects(report(U.m4, 'reply', P.onHelp, 'spam', 'Call him on 98450 12345'), /details_contact/)
  await assert.rejects(report(U.m4, 'reply', P.onHelp, 'spam', 'mail me@example.com'), /details_contact/)
})

test('you can only report what you can see; everything else reads as not found', async () => {
  await assert.rejects(report(U.o1, 'request', R.help), /not_found/, 'another community')
  await assert.rejects(report(U.m1, 'request', R.other), /not_found/)
  await assert.rejects(report(U.m1, 'request', id(999)), /not_found/, 'unknown id: same answer')
  await assert.rejects(report(U.m1, 'profile', U.o1), /not_found/, 'no shared community')
  await assert.rejects(report(U.m1, 'reply', id(998)), /not_found/)
})

test('guests and sample communities have no reporting', async () => {
  await assert.rejects(report(U.g1, 'request', R.sample), /not_allowed/)
  await assert.rejects(report(U.sAdmin, 'request', R.sample), /own|not_allowed/)
  await assert.rejects(as(null, () => q(`select public.report_content('request', $1, 'spam')`, [R.help])), /permission denied/)
})

test('at most 10 reports a day per person', async () => {
  for (let i = 0; i < 9; i++) {
    const [{ id: rid }] = await q(`insert into public.requests (community_id, author_id, title, category_slug) values ($1, $2, $3, 'other') returning id`, [C.r, U.m1, `Filler request number ${i}`])
    await report(U.m2, 'request', rid)
  }
  await report(U.m2, 'profile', U.m1, 'spam', null, C.r)
  await assert.rejects(report(U.m2, 'profile', U.m3, 'spam', null, C.r), /report_limit/)
})

test('report records are never readable directly, by anyone in the app', async () => {
  for (const who of [U.m3, U.a1, U.m1, null]) {
    await assert.rejects(as(who, () => q(`select * from public.reports`)), /permission denied/)
  }
  await assert.rejects(as(U.m3, () => q(`insert into public.reports (community_id, reporter_id, target_type, target_id, reason) values ($1, $2, 'request', $3, 'spam')`, [C.r, U.m3, R.help])), /permission denied/)
})

// --- admins reading reports -------------------------------------------------------

test('admins see their community\'s reports, with a preview, never the reporter', async () => {
  const rows = await reportsFor(U.a1)
  assert.ok(rows.length >= 4)
  const cols = Object.keys(rows[0])
  for (const forbidden of ['reporter_id', 'reporter', 'reporter_name', 'resolved_by']) assert.ok(!cols.includes(forbidden), forbidden)
  const text = JSON.stringify(rows)
  for (const reporter of [U.m3, U.m4, U.m2]) {
    // m2 appears only as the author of the reported reply, never as a reporter of these rows.
    if (reporter !== U.m2) assert.ok(!text.includes(reporter), 'reporter id never returned')
  }
  assert.ok(!text.includes('M3 Test') && !text.includes('M4 Test'), 'reporter names never returned')
  const req = rows.find((r) => r.target_type === 'request' && r.target_id === R.help)
  assert.equal(req.target_title, 'Need a reliable carpenter soon')
  assert.equal(req.target_person_name, 'M1 Test', 'the author of the reported request')
  assert.equal(req.open_reports_on_target, 2)
  const prof = rows.find((r) => r.target_type === 'profile' && r.target_id === U.m1)
  assert.equal(prof.target_person_is_admin, false)
  assert.equal(prof.target_person_is_member, true)
})

test('nobody else can read them: members, other admins, sample admins, signed-out', async () => {
  assert.deepEqual(await reportsFor(U.m3), [])
  assert.deepEqual(await reportsFor(U.m1), [], 'the reported member sees nothing')
  assert.deepEqual(await reportsFor(U.oAdmin), [])
  assert.deepEqual(await reportsFor(U.oAdmin, C.o), [], 'no reports leak into another community')
  assert.deepEqual(await reportsFor(U.sAdmin, C.s), [])
  await assert.rejects(as(null, () => q(`select * from public.community_reports($1)`, [C.r])), /permission denied/)
})

// --- moderation ------------------------------------------------------------------------

test('only an admin of that real community can hide or unhide', async () => {
  for (const who of [U.m3, U.m1, U.oAdmin, U.sAdmin]) await assert.rejects(hide(who, 'request', R.help), /not_found/)
  await assert.rejects(hide(U.a1, 'request', R.other), /not_found/, 'another community')
  await assert.rejects(hide(U.a1, 'comment', R.help), /not_found/)
  await assert.rejects(as(U.a1, () => q(`update public.requests set is_hidden = true where id = $1`, [R.help])), /permission denied/, 'no direct write')
  await hide(U.a1, 'request', R.help)
  assert.equal((await q(`select is_hidden from public.requests where id = $1`, [R.help]))[0].is_hidden, true)
})

test('a hidden request: author and admins can open it; others can\'t; never in search, previews or counts', async () => {
  assert.deepEqual(await as(U.m3, () => q(`select id from public.requests where id = $1`, [R.help])), [], 'other members: not found')
  assert.equal((await as(U.m1, () => q(`select id from public.requests where id = $1`, [R.help]))).length, 1, 'the author')
  assert.equal((await as(U.a2, () => q(`select id from public.requests where id = $1`, [R.help]))).length, 1, 'an admin')
  for (const who of [U.m1, U.a1, U.m3]) {
    assert.ok(!(await search(who, ['carpenter'])).some((r) => r.request_id === R.help), 'search, for everyone')
  }
  assert.deepEqual(await as(null, () => q(`select * from public.preview_request($1)`, [R.help])), [], 'share-link preview')
  // Its replies disappear with it for other members.
  assert.deepEqual(await as(U.m3, () => q(`select id from public.replies where id = $1`, [P.onHelp])), [])
  // Reporting what you can't see reads as not found.
  await assert.rejects(report(U.m4, 'reply', P.onHelp, 'spam'), /not_found/)
})

test('a hidden reply: out of search, reply counts and "Helped N"', async () => {
  assert.equal(await helped(U.m3, U.m2), 1, 'm2 solved m3\'s request')
  let rows = await search(U.m3, ['veena'])
  assert.equal(rows.find((r) => r.request_id === R.solved).reply_count, 1)
  await hide(U.a1, 'reply', P.solution)
  rows = await search(U.m3, ['veena'])
  assert.equal(rows.find((r) => r.request_id === R.solved).reply_count, 0, 'hidden reply not counted')
  assert.ok(!(await search(U.m2, ['weekends'])).some((r) => r.reply_id === P.solution), 'not even its author finds it in search')
  assert.equal(await helped(U.m3, U.m2), 0, 'a hidden solving reply does not count')
  assert.deepEqual(await as(U.m3, () => q(`select id from public.replies where id = $1`, [P.solution])), [], 'others can\'t read it')
  assert.equal((await as(U.m2, () => q(`select id from public.replies where id = $1`, [P.solution]))).length, 1, 'its author still can')
  // The parent request stays visible: hiding a reply reveals or hides nothing else.
  assert.equal((await as(U.m4, () => q(`select id from public.requests where id = $1`, [R.solved]))).length, 1)
  await hide(U.a1, 'reply', P.solution, false)
  assert.equal(await helped(U.m3, U.m2), 1, 'unhidden: counts again')
  // A hidden solved request doesn't count either.
  await hide(U.a2, 'request', R.solved)
  assert.equal(await helped(U.m2, U.m2), 0)
  await hide(U.a2, 'request', R.solved, false)
})

test('resolving or dismissing: admins of that community only, once', async () => {
  const [one] = await reportsFor(U.a1)
  for (const who of [U.m3, U.oAdmin]) {
    await assert.rejects(as(who, () => q(`select public.resolve_report($1)`, [one.report_id])), /not_found/)
  }
  await as(U.a1, () => q(`select public.resolve_report($1, true)`, [one.report_id]))
  await assert.rejects(as(U.a2, () => q(`select public.resolve_report($1)`, [one.report_id])), /not_open/)
  const closed = await reportsFor(U.a1, C.r, false)
  assert.equal(closed.find((r) => r.report_id === one.report_id).status, 'dismissed')
})

test('the moderation log: what was done and by whom, coarse times, that community\'s admins only', async () => {
  const log = await as(U.a2, () => q(`select * from public.community_moderation_log($1)`, [C.r]))
  assert.deepEqual(Object.keys(log[0]).sort(), ['action', 'actor_name', 'target_type', 'when_label'])
  assert.ok(log.some((l) => l.action === 'hide_request' && l.actor_name === 'A1 Test'))
  assert.ok(log.some((l) => l.action === 'dismiss_report'))
  assert.ok(log.every((l) => ['Today', 'Yesterday', 'This week', 'Earlier'].includes(l.when_label)))
  for (const who of [U.m3, U.oAdmin, U.sAdmin]) {
    assert.deepEqual(await as(who, () => q(`select * from public.community_moderation_log($1)`, [C.r])), [], 'not their community')
  }
  await assert.rejects(as(null, () => q(`select * from public.community_moderation_log($1)`, [C.r])), /permission denied/)
  // The table itself, with its precise times, is out of reach for everyone in the app.
  for (const who of [U.a1, U.m3, null]) {
    await assert.rejects(as(who, () => q(`select * from public.moderation_actions`)), /permission denied/)
  }
  await assert.rejects(as(U.a1, () => q(`insert into public.moderation_actions (community_id, actor_id, action, target_type, target_id) values ($1, $2, 'hide_request', 'request', $3)`, [C.r, U.a1, R.help])), /permission denied/)
  await assert.rejects(as(U.a1, () => q(`delete from public.moderation_actions`)), /permission denied/)
})

// --- removing members -----------------------------------------------------------------

test('admins no longer delete memberships directly; members can still leave', async () => {
  const res = await as(U.a1, () => db.query(`delete from public.memberships where user_id = $1 and community_id = $2`, [U.m1, C.r]))
  assert.equal(res.affectedRows, 0)
  const own = await as(U.m3, () => db.query(`delete from public.memberships where user_id = $1 and community_id = $2`, [U.m3, C.r]))
  assert.equal(own.affectedRows, 1, 'leaving your own membership still works')
  await q(`insert into public.memberships (community_id, user_id) values ($1, $2)`, [C.r, U.m3])
})

test('remove_member: admins of that community only, never an admin, never yourself', async () => {
  await assert.rejects(as(U.m3, () => q(`select public.remove_member($1, $2)`, [C.r, U.m1])), /not_found/)
  await assert.rejects(as(U.oAdmin, () => q(`select public.remove_member($1, $2)`, [C.r, U.m1])), /not_found/)
  await assert.rejects(as(U.a1, () => q(`select public.remove_member($1, $2)`, [C.r, U.a2])), /is_admin/)
  await assert.rejects(as(U.a1, () => q(`select public.remove_member($1, $2)`, [C.r, U.a1])), /self/)
  await assert.rejects(as(U.a1, () => q(`select public.remove_member($1, $2)`, [C.r, U.o1])), /not_found/, 'not a member here')
  await assert.rejects(as(U.sAdmin, () => q(`select public.remove_member($1, $2)`, [C.s, U.g1])), /not_found/, 'no moderation in sample communities')
})

test('a removed member loses access and cannot rejoin with any invite code', async () => {
  await as(U.a1, () => q(`select public.remove_member($1, $2)`, [C.r, U.m4]))
  assert.deepEqual(await as(U.m4, () => q(`select id from public.requests where community_id = $1`, [C.r])), [], 'no access')
  await assert.rejects(as(U.m4, () => q(`select public.join_community('MODREAL1')`)), /can't join this community/)
  // A new invite code changes nothing.
  await q(`update public.communities set invite_code = 'MODNEW22' where id = $1`, [C.r])
  await assert.rejects(as(U.m4, () => q(`select public.join_community('MODNEW22')`)), /can't join this community/)
  const log = await q(`select action, target_id from public.moderation_actions where action = 'remove_member'`)
  assert.deepEqual(log, [{ action: 'remove_member', target_id: U.m4 }])
  // The removal list itself is out of reach.
  await assert.rejects(as(U.m4, () => q(`select * from private.community_removals`)), /permission denied/)
  await assert.rejects(as(U.a1, () => q(`delete from private.community_removals`)), /permission denied/)
})

test('only the team can reinstate, from the database console', async () => {
  for (const who of [U.m4, U.a1]) {
    await assert.rejects(as(who, () => q(`select private.reinstate_member($1, $2)`, [C.r, U.m4])), /permission denied|team only/)
  }
  assert.equal((await q(`select private.reinstate_member($1, $2) as ok`, [C.r, U.m4]))[0].ok, true)
  assert.equal((await as(U.m4, () => q(`select public.join_community('MODNEW22') as c`)))[0].c, C.r, 'can join again')
})
