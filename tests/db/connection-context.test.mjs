// Phase 3C: removing a connection (directional 30-day cooldown, never a
// block), connecting from a reply or a recommendation with the request kept as
// context, and what context can and can't reveal.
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
  asha: id(1), // asks for a maths tutor
  bala: id(2), // answers
  chitra: id(3), // recommended by dev
  dev: id(4), // recommends chitra, and an outsider
  esha: id(5), // another community
  farooq: id(6), // answers, but hidden from people search
  gita: id(7), hari: id(8), // a separate pair
  sam: id(9), // sample person
  g1: id(10), // guest
}
const C = { real: id(101), other: id(102), demo: id(103) }
const R = { maths: id(201), hidden: id(202), other: id(203), demo: id(204) }
const P = { answer: id(301), recChitra: id(302), recOutside: id(303), hiddenReply: id(304), farooq: id(305), onHidden: id(306), other: id(307), demo: id(308), hariOnHidden: id(309) }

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
  (await as(from, () => q(`select * from public.send_connection_request($1, $2, null, null, $3, $4)`,
    [to, extra.note ?? null, extra.request ?? null, extra.reply ?? null])))[0]
const accept = (who, req) => as(who, () => q(`select public.respond_connection_request($1, true)`, [req]))
const withdraw = (who, req) => as(who, () => q(`select public.withdraw_connection_request($1)`, [req]))
const remove = (who, other) => as(who, () => q(`select public.remove_connection($1) as s`, [other]))
const block = (who, other) => as(who, () => q(`select public.block_member($1)`, [other]))
const unblock = (who, other) => as(who, () => q(`select public.unblock_member($1)`, [other]))
const contacts = (who, others) => as(who, () => q(`select value from public.connection_contacts($1)`, [others]))
const pair = (a, b) => q(`select * from public.connection_requests where $1 in (from_user, to_user) and $2 in (from_user, to_user) order by created_at`, [a, b])
const connect = async (a, b) => {
  const r = await send(a, b)
  assert.equal(r.outcome, 'sent')
  await accept(b, r.request_id)
  return r.request_id
}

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
    insert into public.communities (id, slug, name, invite_code, is_sample) values
      ('${C.real}', 'real', 'Banyan Test Residency', 'CTX00001', false),
      ('${C.other}', 'other', 'Other Towers', 'CTX00002', false),
      ('${C.demo}', 'demo', 'Demo Grove', 'CTX00003', true);
    insert into public.memberships (community_id, user_id) values
      ${['asha', 'bala', 'chitra', 'dev', 'farooq', 'gita', 'hari'].map((k) => `('${C.real}', '${U[k]}')`).join(', ')},
      ('${C.other}', '${U.esha}'), ('${C.demo}', '${U.sam}'), ('${C.demo}', '${U.g1}');
    update public.profiles set discoverable = false where id = '${U.farooq}';

    insert into public.requests (id, community_id, author_id, title, category_slug, is_hidden) values
      ('${R.maths}', '${C.real}', '${U.asha}', 'Looking for a maths tutor for my daughter', 'tutors', false),
      ('${R.hidden}', '${C.real}', '${U.asha}', 'Private: a hidden request', 'other', true),
      ('${R.other}', '${C.other}', '${U.esha}', 'Plumber needed in Other Towers', 'home-repair', false),
      ('${R.demo}', '${C.demo}', '${U.g1}', 'Yoga for beginners?', 'other', false);
    insert into public.replies (id, request_id, author_id, kind, body, recommended_user_id, ext_name, ext_trade, is_hidden, is_simulated) values
      ('${P.answer}', '${R.maths}', '${U.bala}', 'offer', 'I teach maths in the evenings.', null, null, null, false, false),
      ('${P.recChitra}', '${R.maths}', '${U.dev}', 'recommend', 'Chitra tutors Class 8 to 12.', '${U.chitra}', null, null, false, false),
      ('${P.recOutside}', '${R.maths}', '${U.dev}', 'recommend', 'Ramesh sir is good.', null, 'Ramesh', 'Maths tutor', false, false),
      ('${P.hiddenReply}', '${R.maths}', '${U.bala}', 'answer', 'Hidden by an admin.', null, null, null, true, false),
      ('${P.farooq}', '${R.maths}', '${U.farooq}', 'answer', 'Try the library.', null, null, null, false, false),
      ('${P.onHidden}', '${R.hidden}', '${U.bala}', 'answer', 'On the hidden request.', null, null, null, false, false),
      ('${P.hariOnHidden}', '${R.hidden}', '${U.hari}', 'offer', 'Happy to help with this.', null, null, null, false, false),
      ('${P.other}', '${R.other}', '${U.esha}', 'answer', 'Elsewhere.', null, null, null, false, false),
      ('${P.demo}', '${R.demo}', '${U.sam}', 'offer', 'Morning yoga, beginners welcome.', null, null, null, false, true);
    insert into public.profile_contacts (user_id, method, value, share_with_connections) values
      ('${U.bala}', 'whatsapp', '+91 98450 22222', true),
      ('${U.chitra}', 'phone', '+91 98450 33333', true),
      ('${U.hari}', 'email', 'hari@example.test', true);
  `)
})

// --- connecting from a reply ------------------------------------------------------
// Only the person who asked may connect from replies on their request. Each
// refusal below is made by Asha, the asker, so every other check is proven on
// its own (a non-author is refused before any of them).

test('context cannot be made up, even by the asker', async () => {
  const refuse = (to, ctx, why) => assert.rejects(send(U.asha, to, ctx), /bad_context/, why)
  // The recommendation names an outsider, not Chitra; Chitra isn't its author either.
  await refuse(U.chitra, { request: R.maths, reply: P.recOutside }, 'outsider recommendation never targets a member')
  // The reply doesn't belong to that request.
  await refuse(U.bala, { request: R.demo, reply: P.answer }, 'reply/request mismatch')
  await refuse(U.bala, { request: R.maths, reply: P.onHidden }, 'reply from another request')
  // Half a context.
  await refuse(U.bala, { request: R.maths }, 'request without reply')
  await refuse(U.bala, { reply: P.answer }, 'reply without request')
  // A hidden reply, an unknown id.
  await refuse(U.bala, { request: R.maths, reply: P.hiddenReply }, 'hidden reply')
  await refuse(U.bala, { request: id(999), reply: id(998) }, 'unknown ids')
  // Wrong person for the reply.
  await refuse(U.dev, { request: R.maths, reply: P.answer }, 'dev did not write that reply')
  const [{ n }] = await q(`select count(*)::int as n from public.connection_requests where from_user = $1`, [U.asha])
  assert.equal(n, 0, 'nothing was created')
})

test("only the request's author can connect from its replies", async () => {
  // Gita and Dev are members who can see the request; neither asked it.
  await assert.rejects(send(U.gita, U.bala, { request: R.maths, reply: P.answer }), /bad_context/, 'a member viewing the request')
  await assert.rejects(send(U.gita, U.chitra, { request: R.maths, reply: P.recChitra }), /bad_context/, 'nor via a recommendation')
  await assert.rejects(send(U.dev, U.bala, { request: R.maths, reply: P.answer }), /bad_context/, 'not even someone who replied')
  const [{ n }] = await q(`select count(*)::int as n from public.connection_requests where from_user in ($1, $2)`, [U.gita, U.dev])
  assert.equal(n, 0, 'nothing was created')
  // Without a request context, the ordinary profile-based request still works.
  const plain = await send(U.gita, U.bala)
  assert.equal(plain.outcome, 'sent')
  await withdraw(U.gita, plain.request_id)
})

test('the asker connects with the author of a reply; the request and reply are kept as context', async () => {
  const r = await send(U.asha, U.bala, { request: R.maths, reply: P.answer, note: 'Thanks for offering!' })
  assert.equal(r.outcome, 'sent')
  const [row] = await q(`select * from public.connection_requests where id = $1`, [r.request_id])
  assert.equal(row.context_request_id, R.maths)
  assert.equal(row.context_reply_id, P.answer)
  assert.equal(row.context_community_id, C.real, "context community is the request's")
  // The recipient sees the context and, being a member, the request title.
  const seen = await as(U.bala, () => q(`select context_request_id from public.connection_requests where id = $1`, [r.request_id]))
  assert.equal(seen[0].context_request_id, R.maths)
  const title = await as(U.bala, () => q(`select title from public.requests where id = $1`, [R.maths]))
  assert.equal(title[0].title, 'Looking for a maths tutor for my daughter')
})

test('the asker connects with the GRPLY member a reply recommends, and with the recommender', async () => {
  const r = await send(U.asha, U.chitra, { request: R.maths, reply: P.recChitra })
  assert.equal(r.outcome, 'sent')
  const d = await send(U.asha, U.dev, { request: R.maths, reply: P.recOutside })
  assert.equal(d.outcome, 'sent', 'the recommender (reply author) is a valid target')
  await withdraw(U.asha, d.request_id)
})

test('the asker can use their own hidden request; nobody else can; it never leaks', async () => {
  // Asha's request is hidden from everyone else but still hers.
  const r = await send(U.asha, U.hari, { request: R.hidden, reply: P.hariOnHidden })
  assert.equal(r.outcome, 'sent')
  assert.equal((await q(`select context_request_id from public.connection_requests where id = $1`, [r.request_id]))[0].context_request_id, R.hidden)
  // Someone else can't use it.
  await assert.rejects(send(U.gita, U.bala, { request: R.hidden, reply: P.onHidden }), /bad_context/)
  // The recipient can't read the hidden request through the context it carries.
  assert.deepEqual(await as(U.hari, () => q(`select title from public.requests where id = $1`, [R.hidden])), [])
  assert.deepEqual(await as(U.dev, () => q(`select body from public.replies where id = $1`, [P.onHidden])), [])
  await withdraw(U.asha, r.request_id)
})

test('every existing rule still applies to contextual requests', async () => {
  await assert.rejects(send(U.bala, U.bala, { request: R.maths, reply: P.answer }), /self/)
  await assert.rejects(send(U.asha, U.farooq, { request: R.maths, reply: P.farooq }), /not_available/, 'hidden from people search')
  await assert.rejects(send(U.asha, U.esha, { request: R.other, reply: P.other }), /not_available/, 'another community')
  assert.equal((await send(U.asha, U.bala, { request: R.maths, reply: P.answer })).outcome, 'already_requested')
  assert.equal((await send(U.bala, U.asha)).outcome, 'they_requested')
  await block(U.chitra, U.dev)
  await assert.rejects(send(U.dev, U.chitra, { request: R.maths, reply: P.recChitra }), /not_available/, 'blocked')
  await unblock(U.chitra, U.dev)
})

test('guests and demo replies never reach real members', async () => {
  await assert.rejects(send(U.g1, U.bala, { request: R.maths, reply: P.answer }), /not_available/)
  await assert.rejects(send(U.asha, U.sam, { request: R.demo, reply: P.demo }), /not_available/)
  // Inside the demo, a guest may connect with the sample neighbour who replied.
  const r = await send(U.g1, U.sam, { request: R.demo, reply: P.demo })
  assert.equal(r.outcome, 'sent')
  const [row] = await q(`select is_simulated from public.connection_requests where id = $1`, [r.request_id])
  assert.equal(row.is_simulated, false, 'the guest\'s own request is theirs; only simulated answers are marked')
})

// --- removing a connection --------------------------------------------------------------

test('a participant removes an accepted connection: recorded, not a block, contact gone', async () => {
  const req = (await pair(U.asha, U.bala)).at(-1).id
  await accept(U.bala, req)
  assert.equal((await contacts(U.asha, [U.bala])).length, 1, 'connected and shared')
  const blocksBefore = (await q(`select count(*)::int as n from public.member_blocks`))[0].n

  const [{ s }] = await remove(U.asha, U.bala)
  assert.equal(s, 'removed')
  const [row] = await q(`select status, removed_by, removed_at from public.connection_requests where id = $1`, [req])
  assert.equal(row.status, 'removed')
  assert.equal(row.removed_by, U.asha)
  assert.ok(row.removed_at)
  assert.deepEqual(await contacts(U.asha, [U.bala]), [], 'contact ends on the next lookup')
  assert.deepEqual(await contacts(U.bala, [U.asha]), [])
  assert.equal((await q(`select count(*)::int as n from public.member_blocks`))[0].n, blocksBefore, 'no block created')
  const [ev] = await q(`select name from public.events where entity_id = $1 and name = 'connection.removed'`, [req])
  assert.ok(ev, 'removal is recorded as an event')
})

test('only a participant, only an accepted connection', async () => {
  const req = await connect(U.gita, U.hari)
  await assert.rejects(remove(U.dev, U.gita), /not_connected/, 'dev is not connected to gita')
  await assert.rejects(remove(U.gita, U.gita), /self/)
  assert.equal((await q(`select status from public.connection_requests where id = $1`, [req]))[0].status, 'accepted', 'untouched')
  // A pending request is not a connection.
  const pending = await send(U.chitra, U.hari)
  await assert.rejects(remove(U.chitra, U.hari), /not_connected/)
  await assert.rejects(remove(U.hari, U.chitra), /not_connected/)
  assert.equal((await q(`select status from public.connection_requests where id = $1`, [pending.request_id]))[0].status, 'pending')
  await withdraw(U.chitra, pending.request_id)
  await assert.rejects(remove(U.asha, U.bala), /not_connected/, 'already removed')
  await assert.rejects(as(null, () => q(`select public.remove_connection($1)`, [U.bala])), /permission denied/)
})

test('directional cooldown: the removed person waits 30 days; the remover does not', async () => {
  await assert.rejects(send(U.bala, U.asha), /try_later/, 'Bala was removed by Asha')
  const back = await send(U.asha, U.bala)
  assert.equal(back.outcome, 'sent', 'Asha may ask Bala again')
  // Bala may accept Asha's new request; the cooldown only stops Bala starting one.
  await withdraw(U.asha, back.request_id)
  // Other pairs are unaffected.
  assert.equal((await send(U.bala, U.dev)).outcome, 'sent')
  assert.equal((await send(U.chitra, U.asha)).outcome, 'they_requested', 'chitra ↔ asha state is its own')
})

test('the cooldown ends after 30 days', async () => {
  await q(`update public.connection_requests set removed_at = now() - interval '31 days', created_at = now() - interval '31 days'
           where status = 'removed' and removed_by = $1`, [U.asha])
  await q(`update public.connection_requests set created_at = now() - interval '31 days'
           where from_user = $1 and to_user = $2 and status = 'withdrawn'`, [U.asha, U.bala])
  assert.equal((await send(U.bala, U.asha)).outcome, 'sent')
})

test('removal can\'t be faked or skipped through the API', async () => {
  const req = (await pair(U.gita, U.hari)).at(-1).id
  for (const sql of [
    `update public.connection_requests set status = 'removed', removed_by = '${U.hari}', removed_at = now() where id = '${req}'`,
    `update public.connection_requests set removed_at = now() - interval '40 days' where removed_by is not null`,
    `delete from public.connection_requests where id = '${req}'`,
  ]) {
    await assert.rejects(as(U.gita, () => q(sql)), /permission denied/, sql)
  }
  // The table refuses a removed row without a time, and a time without removal.
  await assert.rejects(q(`update public.connection_requests set status = 'removed' where id = $1`, [req]), /removed_has_time/)
  await assert.rejects(q(`update public.connection_requests set removed_at = now() where id = $1`, [req]), /removed_has_time/)
})

test('remove and block stay separate: removal never undoes a block; unblock never restores a connection', async () => {
  // Gita and Hari are connected; Hari shares. Gita removes, then Hari blocks Gita.
  assert.equal((await contacts(U.gita, [U.hari])).length, 1)
  await remove(U.gita, U.hari)
  await block(U.hari, U.gita)
  await assert.rejects(remove(U.hari, U.gita), /not_connected/, 'nothing left to remove')
  assert.equal((await q(`select count(*)::int as n from public.member_blocks where blocker_id = $1 and blocked_id = $2`, [U.hari, U.gita]))[0].n, 1, 'block intact')
  await assert.rejects(send(U.gita, U.hari), /not_available/, 'blocked: same message as always')
  await unblock(U.hari, U.gita)
  assert.deepEqual(await contacts(U.gita, [U.hari]), [], 'unblocking restores nothing')
  const live = (await pair(U.gita, U.hari)).filter((r) => r.status === 'accepted')
  assert.equal(live.length, 0)
  // Gita removed Hari, so Gita (the remover) may ask again; Hari's block is gone.
  assert.equal((await send(U.gita, U.hari)).outcome, 'sent')
})

test('a block on a connected pair still ends it the old way (withdrawn), not as a removal', async () => {
  const req = await connect(U.dev, U.chitra)
  await block(U.dev, U.chitra)
  const [row] = await q(`select status, removed_by from public.connection_requests where id = $1`, [req])
  assert.equal(row.status, 'withdrawn')
  assert.equal(row.removed_by, null, 'blocking is not recorded as a removal, so no removal cooldown applies')
  await unblock(U.dev, U.chitra)
})

// --- what context reveals ----------------------------------------------------------------

test('nobody can see other people\'s connections: no mutual connections, no counts', async () => {
  // Dev is not part of Asha ↔ Bala or Gita ↔ Hari.
  const rows = await as(U.dev, () => q(`select from_user, to_user from public.connection_requests`))
  assert.ok(rows.every((r) => r.from_user === U.dev || r.to_user === U.dev), 'only rows Dev is in')
  // No API function returns relationship data about others.
  const fns = await q(`select p.proname, pg_get_function_result(p.oid) as result from pg_proc p
                       join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'`)
  for (const f of fns) assert.ok(!/mutual/i.test(f.proname + f.result), `${f.proname} exposes nothing mutual`)
})
