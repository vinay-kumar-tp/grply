// Phase 4B: Community Demand Pulse. Aggregates only, at least 5 distinct
// authors per statistic, banded counts, fixed windows, members only, and
// sample and real data kept apart.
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
const real = Array.from({ length: 8 }, (_, i) => id(1 + i)) // r1..r8 in R
const outsider = id(20) // in O only
const samples = Array.from({ length: 6 }, (_, i) => id(30 + i)) // sample people in S
const guests = Array.from({ length: 6 }, (_, i) => id(40 + i)) // guests in S
const C = { r: id(101), o: id(102), s: id(103) }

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
const pulse = (who, community, days) => as(who, () => q(`select * from public.demand_pulse($1, $2)`, [community, days]))
const section = (rows, name) => rows.filter((r) => r.section === name)
const slugs = (rows, name) => section(rows, name).map((r) => r.category_slug)
let seq = 0
async function ask(author, community, category, daysAgo, extra = {}) {
  seq++
  const [r] = await q(
    `insert into public.requests (community_id, author_id, title, category_slug, status, is_hidden, created_at)
     values ($1, $2, $3, $4, $5, $6, now() - make_interval(secs => $7)) returning id`,
    [community, author, `Request number ${seq} here`, category, extra.status ?? 'open', extra.hidden ?? false, daysAgo * 86400],
  )
  return r.id
}

before(async () => {
  await db.exec(await readFile(path.join(root, 'tests/db/supabase-shim.sql'), 'utf8'))
  const dir = path.join(root, 'supabase/migrations')
  for (const file of (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort()) {
    await db.exec(await readFile(path.join(dir, file), 'utf8'))
  }
  const users = [...real.map((u) => [u, false]), [outsider, false], ...samples.map((u) => [u, false]), ...guests.map((u) => [u, true])]
  for (const [uid, guest] of users) {
    await db.query(`insert into auth.users (id, email, raw_user_meta_data, is_anonymous) values ($1, $2, $3, $4)`, [
      uid, guest ? null : `${uid.slice(-4)}@example.test`, { full_name: `Person ${uid.slice(-2)}` }, guest,
    ])
  }
  await db.exec(`
    insert into public.communities (id, slug, name, invite_code, is_sample) values
      ('${C.r}', 'pulse-real', 'Pulse Real', 'PULSE001', false),
      ('${C.o}', 'pulse-other', 'Pulse Other', 'PULSE002', false),
      ('${C.s}', 'pulse-sample', 'Pulse Sample', 'PULSE003', true);
    insert into public.memberships (community_id, user_id) values
      ${real.map((u) => `('${C.r}', '${u}')`).join(', ')},
      ('${C.o}', '${outsider}'),
      ${samples.map((u) => `('${C.s}', '${u}')`).join(', ')},
      ${guests.map((u) => `('${C.s}', '${u}')`).join(', ')};
  `)
  // Real community R:
  //  tutors:      5 authors (r1..r5) within 30 days, all open  -> shown
  //  home-repair: 4 authors (r1..r4), r1 asks 6 times          -> never shown
  //  pets:        1 author (r6) asks 10 times                    -> never shown
  for (const [i, u] of real.slice(0, 5).entries()) await ask(u, C.r, 'tutors', 2 + i * 5)
  for (const [i, u] of real.slice(0, 4).entries()) await ask(u, C.r, 'home-repair', 3 + i)
  for (let i = 0; i < 5; i++) await ask(real[0], C.r, 'home-repair', 1 + i)
  for (let i = 0; i < 10; i++) await ask(real[5], C.r, 'pets', 1 + i)
  // Another community, same category: never counted in R.
  await ask(outsider, C.o, 'tutors', 1)
})

test('signed-out visitors cannot call it at all', async () => {
  await assert.rejects(as(null, () => q(`select * from public.demand_pulse($1, 30)`, [C.r])), /permission denied/)
})

test('members only: a non-member gets exactly what an unknown community gets (nothing)', async () => {
  assert.ok((await pulse(real[0], C.r, 30)).length > 0, 'a member sees the pulse')
  assert.deepEqual(await pulse(outsider, C.r, 30), [])
  assert.deepEqual(await pulse(outsider, id(999), 30), [])
  assert.deepEqual(await pulse(real[0], id(999), 30), [])
})

test('five distinct authors show a category; four do not; one prolific author does not', async () => {
  const rows = await pulse(real[0], C.r, 30)
  assert.deepEqual(slugs(rows, 'top'), ['tutors'], 'home-repair (4 authors, 9 requests) and pets (1 author, 10 requests) stay hidden')
  assert.deepEqual(section(rows, 'top')[0], { section: 'top', rank: 1, category_slug: 'tutors', category_label: 'Tutors & classes', band: '5-9' })
})

test('only bands, never exact counts; no totals, no hint of what was hidden', async () => {
  const rows = await pulse(real[0], C.r, 30)
  for (const r of rows) {
    assert.deepEqual(Object.keys(r).sort(), ['band', 'category_label', 'category_slug', 'rank', 'section'])
    assert.ok(['5-9', '10-19', '20-49', '50-99', '100+'].includes(r.band))
  }
  // Ranks have no gaps where a hidden category would have been.
  for (const name of ['top', 'open', 'recurring']) {
    assert.deepEqual(section(rows, name).map((r) => r.rank), section(rows, name).map((_, i) => i + 1))
  }
  assert.ok(!JSON.stringify(rows).includes('home-repair') && !JSON.stringify(rows).includes('pets'))
})

test('replies and votes never inflate demand', async () => {
  const [home] = await q(`select id from public.requests where community_id = $1 and category_slug = 'home-repair' limit 1`, [C.r])
  for (const u of real.slice(4, 8)) {
    await q(`insert into public.replies (request_id, author_id, kind, body) values ($1, $2, 'answer', 'Me too, following this')`, [home.id, u])
  }
  assert.ok(!slugs(await pulse(real[0], C.r, 90), 'top').includes('home-repair'), 'four repliers did not make it five authors')
})

test('open requests need their own five authors; solving and reopening move them', async () => {
  let rows = await pulse(real[0], C.r, 30)
  assert.deepEqual(slugs(rows, 'open'), ['tutors'])
  const [one] = await q(`select id from public.requests where community_id = $1 and category_slug = 'tutors' and author_id = $2`, [C.r, real[0]])
  await q(`update public.requests set status = 'solved' where id = $1`, [one.id])
  rows = await pulse(real[0], C.r, 30)
  assert.deepEqual(slugs(rows, 'top'), ['tutors'], 'still five authors asked')
  assert.deepEqual(slugs(rows, 'open'), [], 'only four still open: hidden, not "4"')
  await q(`update public.requests set status = 'open' where id = $1`, [one.id])
  assert.deepEqual(slugs(await pulse(real[0], C.r, 30), 'open'), ['tutors'], 'reopened counts as open again')
})

test('deleted and hidden requests stop counting', async () => {
  const [one] = await q(`select id from public.requests where community_id = $1 and category_slug = 'tutors' and author_id = $2`, [C.r, real[4]])
  await q(`update public.requests set is_hidden = true where id = $1`, [one.id])
  assert.deepEqual(slugs(await pulse(real[0], C.r, 30), 'top'), [], 'hidden by moderation')
  await q(`update public.requests set is_hidden = false where id = $1`, [one.id])
  const copy = await ask(real[6], C.r, 'tutors', 3)
  await q(`delete from public.requests where id = $1`, [one.id])
  assert.deepEqual(slugs(await pulse(real[0], C.r, 30), 'top'), ['tutors'], 'r7 replaces the deleted r5')
  await q(`delete from public.requests where id = $1`, [copy])
  assert.deepEqual(slugs(await pulse(real[0], C.r, 30), 'top'), [], 'deleted: back to four authors')
  await ask(real[4], C.r, 'tutors', 22)
})

test('time windows use creation time, with exact boundaries; only 7, 30 and 90 days', async () => {
  // Tutors authors were created 2, 7, 12, 17 and 22 days ago (r5 re-asked at 22).
  assert.deepEqual(slugs(await pulse(real[0], C.r, 7), 'top'), [], 'last 7 days: only two authors')
  assert.deepEqual(slugs(await pulse(real[0], C.r, 30), 'top'), ['tutors'])
  // A request 7 days and one minute old is outside the 7-day window.
  for (const u of real.slice(5, 8)) await ask(u, C.r, 'food', 6.9)
  await ask(real[0], C.r, 'food', 6.9)
  const edge = await ask(real[1], C.r, 'food', 7 + 1 / 1440)
  assert.deepEqual(slugs(await pulse(real[0], C.r, 7), 'top'), [], 'four inside, the fifth just outside')
  assert.deepEqual(slugs(await pulse(real[0], C.r, 30), 'top').sort(), ['food', 'tutors'])
  await q(`update public.requests set created_at = now() - interval '6 days' where id = $1`, [edge])
  assert.deepEqual(slugs(await pulse(real[0], C.r, 7), 'top'), ['food'])
  for (const days of [0, 1, 14, 31, 365, -7, null]) {
    assert.deepEqual(await pulse(real[0], C.r, days), [], `window ${days} refused`)
  }
})

test('"keeps coming up" needs five authors over 90 days and a request in each 30-day block', async () => {
  // Home repair: add authors so it qualifies over 90 days, but only in the last 30 days at first.
  for (const u of real.slice(4, 7)) await ask(u, C.r, 'home-repair', 5)
  let rows = await pulse(real[0], C.r, 90)
  assert.ok(slugs(rows, 'top').includes('home-repair'))
  assert.ok(!slugs(rows, 'recurring').includes('home-repair'), 'all in one month: not recurring')
  await ask(real[7], C.r, 'home-repair', 45)
  assert.ok(!slugs(await pulse(real[0], C.r, 90), 'recurring').includes('home-repair'), 'two of three months')
  await ask(real[7], C.r, 'home-repair', 75)
  rows = await pulse(real[0], C.r, 30)
  assert.ok(slugs(rows, 'recurring').includes('home-repair'), 'every month for three months; the same whichever window is picked')
  // Older than 90 days never counts anywhere.
  await ask(real[6], C.r, 'kids-family', 91)
  assert.ok(!JSON.stringify(await pulse(real[0], C.r, 90)).includes('kids-family'))
})

test('other communities never count; a member of two sees each separately', async () => {
  const [tutors] = section(await pulse(real[0], C.r, 30), 'top').filter((r) => r.category_slug === 'tutors')
  assert.equal(tutors.band, '5-9', 'the outsider\'s tutoring request in another community is not added')
  assert.deepEqual(await pulse(outsider, C.o, 30), [], 'one author there')
})

test('sample communities: sample people count, guests never do; real members can\'t see them', async () => {
  // Five guests asking would otherwise be "five authors".
  for (const g of guests.slice(0, 5)) await ask(g, C.s, 'vehicles', 2)
  assert.deepEqual(await pulse(guests[0], C.s, 30), [], 'guests\' requests never count')
  for (const s of samples.slice(0, 5)) await ask(s, C.s, 'vehicles', 3)
  const rows = await pulse(guests[5], C.s, 30)
  assert.deepEqual(slugs(rows, 'top'), ['vehicles'])
  assert.equal(section(rows, 'top')[0].band, '5-9', 'five sample requests, not ten')
  assert.deepEqual(await pulse(real[0], C.s, 30), [], 'a real member cannot read the sample pulse')
  assert.deepEqual(await pulse(guests[0], C.r, 30), [], 'a guest cannot read a real pulse')
})

test('bands, and direct table access stays as before', async () => {
  for (const [n, band] of [[5, '5-9'], [9, '5-9'], [10, '10-19'], [19, '10-19'], [20, '20-49'], [50, '50-99'], [100, '100+']]) {
    assert.equal((await q(`select private.pulse_band($1) as b`, [n]))[0].b, band)
  }
  // The pulse adds no new way to read requests: an outsider still sees none.
  assert.deepEqual(await as(outsider, () => q(`select id from public.requests where community_id = $1`, [C.r])), [])
  await assert.rejects(as(null, () => q(`select private.pulse_band(5)`)), /permission denied/)
})
