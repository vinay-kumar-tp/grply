// Phase 2 knowledge-hub rules: requests, replies, helpful votes, contact
// details, demo-vs-real activity and share-link previews.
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
  alice: '00000000-0000-4000-8000-0000000a1100', // real
  bob: '00000000-0000-4000-8000-0000000b0b00', // real
  sam: '00000000-0000-4000-8000-00000005a500', // sample person
  sue: '00000000-0000-4000-8000-00000005e500', // sample person
  g1: '00000000-0000-4000-8000-0000000e1000', // guest
  g2: '00000000-0000-4000-8000-0000000e2000', // guest
}
const C = { real: '30000000-0000-4000-8000-000000000001', demo: '30000000-0000-4000-8000-000000000002' }
const R = {
  realQ: '31000000-0000-4000-8000-000000000001',
  sampleQ: '31000000-0000-4000-8000-000000000002',
}
const REPLY = { sample: '32000000-0000-4000-8000-000000000001' }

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
const denied = (promise, msg) => assert.rejects(promise, /permission denied|row-level security|violates/i, msg)

before(async () => {
  await db.exec(await readFile(path.join(root, 'tests/db/supabase-shim.sql'), 'utf8'))
  const dir = path.join(root, 'supabase/migrations')
  for (const file of (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort()) {
    await db.exec(await readFile(path.join(dir, file), 'utf8'))
  }
  for (const [name, id] of Object.entries(U)) {
    const guest = name.startsWith('g')
    await db.query(`insert into auth.users (id, email, raw_user_meta_data, is_anonymous) values ($1, $2, $3, $4)`, [
      id, guest ? null : `${name}@example.test`, { full_name: name }, guest,
    ])
  }
  await db.exec(`
    insert into public.communities (id, slug, name, invite_code, is_sample) values
      ('${C.real}', 'real-society', 'Real Society', 'REAL0001', false),
      ('${C.demo}', 'demo-society', 'Demo Society', 'DEMO0001', true);
    insert into public.memberships (community_id, user_id) values
      ('${C.real}', '${U.alice}'), ('${C.real}', '${U.bob}'),
      ('${C.demo}', '${U.sam}'), ('${C.demo}', '${U.sue}'),
      ('${C.demo}', '${U.g1}'), ('${C.demo}', '${U.g2}');
    insert into public.requests (id, community_id, author_id, title, category_slug) values
      ('${R.realQ}',   '${C.real}', '${U.alice}', 'Plumber for a leaking kitchen tap', 'home-repair'),
      ('${R.sampleQ}', '${C.demo}', '${U.sam}',   'Electrician for MCB trips', 'home-repair');
    insert into public.replies (id, request_id, author_id, kind, body, ext_name, ext_trade, ext_area) values
      ('${REPLY.sample}', '${R.sampleQ}', '${U.sue}', 'recommend', 'Suresh fixed ours in an hour', 'Suresh', 'Electrician', 'Siddapura');
    insert into public.helpful_votes (reply_id, user_id) values ('${REPLY.sample}', '${U.sam}');
  `)
})

// --- guest isolation ---------------------------------------------------------

test('guests see sample requests but never other guests\' requests or replies', async () => {
  const [mine] = await as(U.g1, () =>
    rows(`insert into public.requests (community_id, author_id, title) values ($1, $2, 'Guest one asks about tutors') returning id`, [C.demo, U.g1]),
  )
  await as(U.g1, () =>
    db.query(`insert into public.replies (request_id, author_id, body) values ($1, $2, 'Guest one reply on sample')`, [R.sampleQ, U.g1]),
  )

  const g2Requests = await as(U.g2, () => rows(`select id from public.requests`))
  assert.deepEqual(g2Requests.map((r) => r.id), [R.sampleQ], 'guest two sees only the sample request')
  const g2Replies = await as(U.g2, () => rows(`select body from public.replies`))
  assert.deepEqual(g2Replies.map((r) => r.body), ['Suresh fixed ours in an hour'], 'no other guest\'s reply')

  const g1Requests = await as(U.g1, () => rows(`select id from public.requests order by created_at`))
  assert.ok(g1Requests.some((r) => r.id === mine.id), 'guests still see their own request')
})

test('guest helpful votes never change the counts other people see', async () => {
  await as(U.g1, () => db.query(`insert into public.helpful_votes (reply_id, user_id) values ($1, $2)`, [REPLY.sample, U.g1]))
  const seenByG2 = await as(U.g2, () => rows(`select count(*)::int as n from public.helpful_votes where reply_id = $1`, [REPLY.sample]))
  assert.equal(seenByG2[0].n, 1, 'only the sample person\'s vote is visible')
  const seenByG1 = await as(U.g1, () => rows(`select count(*)::int as n from public.helpful_votes where reply_id = $1`, [REPLY.sample]))
  assert.equal(seenByG1[0].n, 2, 'a guest sees their own vote too')
})

test('real members never see sample requests, and the reverse', async () => {
  const alice = await as(U.alice, () => rows(`select id from public.requests`))
  assert.deepEqual(alice.map((r) => r.id), [R.realQ])
  const guest = await as(U.g1, () => rows(`select id from public.requests where id = $1`, [R.realQ]))
  assert.equal(guest.length, 0)
})

// --- ownership ---------------------------------------------------------------

test('requests can be deleted only by their author, and only while unanswered', async () => {
  const [fresh] = await as(U.alice, () =>
    rows(`insert into public.requests (community_id, author_id, title) values ($1, $2, 'Car wash on Sundays?') returning id`, [C.real, U.alice]),
  )
  await as(U.bob, async () => {
    const res = await db.query(`delete from public.requests where id = $1`, [fresh.id])
    assert.equal(res.affectedRows, 0, 'not your request')
  })
  await as(U.bob, () => db.query(`insert into public.replies (request_id, author_id, body) values ($1, $2, 'Try the one near 9th Main')`, [R.realQ, U.bob]))
  await as(U.alice, async () => {
    const answered = await db.query(`delete from public.requests where id = $1`, [R.realQ])
    assert.equal(answered.affectedRows, 0, 'an answered request keeps its discussion')
    const unanswered = await db.query(`delete from public.requests where id = $1`, [fresh.id])
    assert.equal(unanswered.affectedRows, 1, 'an unanswered request can be deleted')
  })
})

test('only the author can edit; edits are marked, solving is not an edit', async () => {
  await as(U.bob, async () => {
    const res = await db.query(`update public.requests set title = 'Bob edits' where id = $1`, [R.realQ])
    assert.equal(res.affectedRows, 0)
  })
  const [reply] = await rows(`select id from public.replies where request_id = $1`, [R.realQ])
  await as(U.alice, () => db.query(`update public.requests set status = 'solved', solved_reply_id = $1 where id = $2`, [reply.id, R.realQ]))
  let [r] = await rows(`select edited_at from public.requests where id = $1`, [R.realQ])
  assert.equal(r.edited_at, null, 'solving does not mark as edited')
  await as(U.alice, () => db.query(`update public.requests set body = 'It drips all night' where id = $1`, [R.realQ]))
  ;[r] = await rows(`select edited_at from public.requests where id = $1`, [R.realQ])
  assert.ok(r.edited_at, 'content changes are marked as edited')
})

// --- contact details ---------------------------------------------------------

test('phone numbers and emails are rejected in requests and replies', async () => {
  const bad = ['Call me on 98450 12345', 'WhatsApp +91-98450-12345', 'mail asha@gmail.com', 'landline 080 2345 6789']
  for (const text of bad) {
    await assert.rejects(
      as(U.alice, () => db.query(`insert into public.requests (community_id, author_id, title, body) values ($1, $2, 'Need help', $3)`, [C.real, U.alice, text])),
      /requests_no_contact_info/,
      text,
    )
    await assert.rejects(
      as(U.bob, () => db.query(`insert into public.replies (request_id, author_id, body) values ($1, $2, $3)`, [R.realQ, U.bob, text])),
      /replies_no_contact_info/,
      text,
    )
  }
  await assert.rejects(
    as(U.bob, () =>
      db.query(`insert into public.replies (request_id, author_id, kind, body, ext_name, ext_area) values ($1, $2, 'recommend', 'Good', 'Suresh', '98450 12345')`, [R.realQ, U.bob])),
    /replies_no_contact_info/,
  )
  // Prices, class ranges and flat numbers are fine.
  await as(U.alice, () =>
    db.query(`insert into public.requests (community_id, author_id, title, body) values ($1, $2, 'Scooter under ₹68,000', 'Class 8–12, flat C-1204, 2 hours')`, [C.real, U.alice]),
  )
})

// --- demo vs real ------------------------------------------------------------

test('users can never mark their own activity as simulated', async () => {
  await denied(
    as(U.bob, () => db.query(`insert into public.replies (request_id, author_id, body, is_simulated) values ($1, $2, 'x', true)`, [R.realQ, U.bob])),
  )
  await denied(
    as(U.g2, () => db.query(`insert into public.helpful_votes (reply_id, user_id, is_simulated) values ($1, $2, true)`, [REPLY.sample, U.g2])),
  )
})

test('events are classified as demo or real by the database', async () => {
  await as(U.alice, () => db.query(`insert into public.events (name, community_id) values ('request.viewed', $1)`, [C.real]))
  await as(U.g1, () => db.query(`insert into public.events (name, community_id) values ('request.viewed', $1)`, [C.demo]))
  await denied(as(U.alice, () => db.query(`insert into public.events (name, is_demo) values ('request.viewed', true)`)))
  const result = await rows(`select user_id, is_demo from public.events order by id`)
  assert.deepEqual(result.map((e) => [e.user_id, e.is_demo]), [[U.alice, false], [U.g1, true]])
})

// --- share-link preview --------------------------------------------------------

test('a shared link reveals only community and category, never the content', async () => {
  const [preview] = await as(null, () => rows(`select * from public.preview_request($1)`, [R.realQ]))
  assert.deepEqual(Object.keys(preview).sort(), ['category_slug', 'community_name', 'is_sample'])
  assert.equal(preview.community_name, 'Real Society')
  assert.equal(preview.category_slug, 'home-repair')
  const outsider = await as(U.g1, () => rows(`select id from public.requests where id = $1`, [R.realQ]))
  assert.equal(outsider.length, 0, 'having the link does not grant access')
})

// --- app and database agree on contact details --------------------------------

test('the Ask form and the database use the same contact-detail rule', async () => {
  const { hasContactInfo } = await import('../../src/lib/requests/contact.ts')
  const samples = [
    'Call me on 98450 12345', 'WhatsApp +91-98450-12345', '+91 (984) 501-2345', 'landline 080 2345 6789',
    'mail asha@gmail.com', 'ASHA.K@Example.co.in',
    'Budget around ₹68,000', 'Class 8–12, flat C-1204, 2 hours', 'Pincode 560011, 4th Block',
    'Between 6 and 9 pm, 2 days a week', 'Year 2021, 9,000 km', 'Maths tutor for Class 8',
  ]
  for (const text of samples) {
    const [{ db_says }] = await rows(`select private.has_contact_info($1) as db_says`, [text])
    assert.equal(hasContactInfo(text), db_says, text)
  }
})
