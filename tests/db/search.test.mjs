// Knowledge search: ranking, matching and, above all, privacy.
// search_knowledge() runs with the caller's permissions, so these tests act
// as different users and check that nothing outside their view leaks into
// results, snippets, counts or ranking.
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
  alice: '00000000-0000-4000-8000-0000000a1101',
  bob: '00000000-0000-4000-8000-0000000b0b01',
  carol: '00000000-0000-4000-8000-0000000ca201',
  sam: '00000000-0000-4000-8000-00000005a501',
  g1: '00000000-0000-4000-8000-0000000e1001',
  g2: '00000000-0000-4000-8000-0000000e2001',
}
const C = {
  r1: '40000000-0000-4000-8000-000000000001',
  r2: '40000000-0000-4000-8000-000000000002',
  demo: '40000000-0000-4000-8000-000000000003',
}
const COMMUNITY_FOR = {
  [U.alice]: C.r1, [U.bob]: C.r1, [U.carol]: C.r2, [U.sam]: C.demo, [U.g1]: C.demo, [U.g2]: C.demo,
}
const Q = (n) => `41000000-0000-4000-8000-${String(n).padStart(12, '0')}`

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
    (
      await db.query(`select * from public.search_knowledge($1::text[], $2, $3, $4)`, [
        groups,
        Object.hasOwn(opts, 'community') ? opts.community : COMMUNITY_FOR[userId] ?? null,
        opts.exclude ?? null,
        opts.limit ?? 50,
      ])
    ).rows,
  )
const ids = (rows) => rows.map((r) => r.request_id)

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
      ('${C.r1}', 'real-one', 'Real One', 'REALONE1', false),
      ('${C.r2}', 'real-two', 'Real Two', 'REALTWO1', false),
      ('${C.demo}', 'demo-one', 'Demo One', 'DEMOONE1', true);
    insert into public.memberships (community_id, user_id) values
      ('${C.r1}', '${U.alice}'), ('${C.r1}', '${U.bob}'),
      ('${C.r2}', '${U.carol}'),
      ('${C.demo}', '${U.sam}'), ('${C.demo}', '${U.g1}'), ('${C.demo}', '${U.g2}');

    insert into public.requests (id, community_id, author_id, title, body, category_slug, created_at) values
      ('${Q(1)}', '${C.r1}', '${U.alice}', 'Electrician for MCB tripping', 'Main switch trips at night', 'home-repair', now() - interval '90 days'),
      ('${Q(2)}', '${C.r1}', '${U.bob}',   'Old house check before Diwali', 'Need an electrician to look at the old switches', 'home-repair', now() - interval '20 days'),
      ('${Q(3)}', '${C.r1}', '${U.alice}', 'Lights flicker in the kitchen', 'Started last week', 'home-repair', now() - interval '10 days'),
      ('${Q(4)}', '${C.r1}', '${U.alice}', 'Maths tutor for Class 10', 'Algebra help before boards', 'tutors', now() - interval '5 days'),
      ('${Q(5)}', '${C.r1}', '${U.bob}',   'Hidden zebrafinch question', 'Removed by an admin', 'other', now() - interval '3 days'),
      ('${Q(6)}', '${C.r2}', '${U.carol}', 'Electrician needed urgently, kingfisher block', 'Sparks from the socket', 'home-repair', now() - interval '2 days'),
      ('${Q(7)}', '${C.demo}', '${U.sam}', 'Electrician for the AC socket', 'Sample question', 'home-repair', now() - interval '8 days'),
      ('${Q(8)}', '${C.demo}', '${U.g1}',  'Guest one private hummingbird question', 'Only guest one should find this', 'other', now() - interval '1 day'),
      ('${Q(9)}', '${C.r1}', '${U.bob}',   'Tailor for alterations', 'Two blouses', 'other', now() - interval '4 days'),
      ('${Q(10)}', '${C.r1}', '${U.alice}', 'Tailor near the market', 'One saree blouse', 'other', now() - interval '4 days');
    update public.requests set is_hidden = true where id = '${Q(5)}';

    insert into public.replies (id, request_id, author_id, kind, body, ext_name, ext_trade) values
      ('42000000-0000-4000-8000-000000000001', '${Q(1)}', '${U.bob}', 'recommend', 'Suresh fixed ours in an hour', 'Suresh', 'Electrician'),
      ('42000000-0000-4000-8000-000000000002', '${Q(3)}', '${U.bob}', 'answer', 'Ask an electrician to check the neutral wire', null, null),
      ('42000000-0000-4000-8000-000000000003', '${Q(4)}', '${U.bob}', 'answer', 'Secret pelican answer', null, null);
    update public.replies set is_hidden = true where id = '42000000-0000-4000-8000-000000000003';
    update public.requests set status = 'solved', solved_reply_id = '42000000-0000-4000-8000-000000000001' where id = '${Q(1)}';
  `)
})

// --- ranking & matching ------------------------------------------------------

test('title matches rank above description, description above reply-only', async () => {
  const rows = await search(U.alice, ['electrician'])
  assert.deepEqual(ids(rows), [Q(1), Q(2), Q(3)])
  assert.deepEqual(rows[0].title_terms, ['electrician'])
  assert.deepEqual(rows[1].title_terms, [])
  assert.deepEqual(rows[1].body_terms, ['electrician'])
  assert.deepEqual(rows[2].body_terms, [])
  assert.deepEqual(rows[2].reply_terms, ['electrician'])
})

test('a request appears once even when several fields match', async () => {
  const rows = await search(U.alice, ['electrician', 'suresh'])
  assert.equal(ids(rows).filter((id) => id === Q(1)).length, 1)
  const first = rows.find((r) => r.request_id === Q(1))
  assert.deepEqual(first.reply_terms, ['electrician', 'suresh'], 'reply matched both groups')
})

test('reply matches carry the reply, its author and whether it was the solution', async () => {
  const rows = await search(U.alice, ['electrician'])
  const solved = rows.find((r) => r.request_id === Q(1))
  assert.equal(solved.status, 'solved')
  assert.equal(solved.reply_is_solution, true)
  assert.equal(solved.reply_author, 'bob')
  const replyOnly = rows.find((r) => r.request_id === Q(3))
  assert.match(replyOnly.reply_body, /neutral wire/)
  assert.equal(replyOnly.reply_count, 1)
})

test('English word forms and typos still match', async () => {
  assert.deepEqual(ids(await search(U.alice, ['tutors'])), [Q(4)], 'plural finds singular')
  assert.ok(ids(await search(U.alice, ['electrican'])).includes(Q(1)), 'one-letter typo')
  assert.deepEqual(ids(await search(U.alice, ['zzzzqqq'])), [], 'nonsense finds nothing')
})

test('synonym groups match any alternative and report the first', async () => {
  const rows = await search(U.alice, ['tutor|tuition|teacher'])
  assert.deepEqual(ids(rows), [Q(4)])
  assert.deepEqual(rows[0].title_terms, ['tutor'])
})

test('ties break by newest first, then by id, so pages are stable', async () => {
  const rows = await search(U.alice, ['tailor'])
  assert.deepEqual(ids(rows), [Q(9), Q(10)].sort(), 'same score and time: id order')
  const again = await search(U.alice, ['tailor'])
  assert.deepEqual(ids(again), ids(rows))
})

test('community filter, exclusion and limit', async () => {
  assert.deepEqual(ids(await search(U.alice, ['electrician'], { exclude: Q(1) })), [Q(2), Q(3)])
  assert.deepEqual(ids(await search(U.alice, ['electrician'], { community: C.r2 })), [], 'not a member there')
  assert.deepEqual(await search(U.alice, ['electrician'], { community: null }), [], 'null never broadens local search')
  assert.equal((await search(U.alice, ['electrician'], { limit: 1 })).length, 1)
  assert.equal((await search(U.alice, ['electrician'], { limit: 100000 })).length, 3, 'huge limits are capped')
})

test('malformed input returns nothing rather than failing', async () => {
  assert.deepEqual(await search(U.alice, []), [])
  assert.deepEqual(await search(U.alice, null), [])
  assert.deepEqual(await search(U.alice, ['', ' ', 'a']), [])
  assert.deepEqual(await search(U.alice, ["'); drop table requests; --"]), [])
  const long = await search(U.alice, ['electrician'.repeat(50)])
  assert.deepEqual(long, [])
  const many = await search(U.alice, Array.from({ length: 40 }, (_, i) => `word${i}`).concat('electrician'))
  assert.deepEqual(many, [], 'only the first 8 groups are used')
})

// --- privacy -------------------------------------------------------------------

test('no results, snippets or counts from communities you are not in', async () => {
  assert.deepEqual(await search(U.alice, ['kingfisher']), [], 'other real community')
  const rows = await search(U.alice, ['electrician'])
  assert.ok(!ids(rows).includes(Q(6)) && !ids(rows).includes(Q(7)))
  assert.deepEqual(await search(U.carol, ['tripping']), [], 'carol cannot see Real One')
})

test('hidden requests and hidden replies are never searched', async () => {
  assert.deepEqual(await search(U.alice, ['zebrafinch']), [], 'hidden request')
  assert.deepEqual(await search(U.alice, ['pelican']), [], 'hidden reply')
  const maths = (await search(U.alice, ['maths']))[0]
  assert.equal(maths.reply_count, 0, 'hidden replies are not counted either')
  assert.equal(maths.reply_body, null)
})

test('guests never find other guests\' posts; real members never find demo content', async () => {
  assert.deepEqual(ids(await search(U.g1, ['hummingbird'])), [Q(8)], 'guest finds their own')
  assert.deepEqual(await search(U.g2, ['hummingbird']), [], 'another guest finds nothing')
  assert.deepEqual(ids(await search(U.g2, ['electrician'])), [Q(7)], 'guests see sample content only')
  assert.deepEqual(await search(U.alice, ['hummingbird']), [])
  assert.ok(!ids(await search(U.alice, ['socket'])).includes(Q(7)), 'real member never sees sample')
})

test('signed-out visitors cannot search at all', async () => {
  await assert.rejects(search(null, ['electrician']), /permission denied/)
})
