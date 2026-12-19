// Row-level security tests for the GRPLY schema.
// Runs every migration in supabase/migrations against an in-memory Postgres
// (PGlite) with a small Supabase stand-in, then acts as different users and
// checks what each one can and cannot see or change.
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

// Fixed ids so failures are readable.
const U = {
  alice: '00000000-0000-4000-8000-00000000a11c',
  bob: '00000000-0000-4000-8000-000000000b0b',
  carol: '00000000-0000-4000-8000-0000000ca201',
  dave: '00000000-0000-4000-8000-000000000da1',
  erin: '00000000-0000-4000-8000-0000000e2140',
  sam: '00000000-0000-4000-8000-000000005a30',
  demo: '00000000-0000-4000-8000-00000000de30',
}
const C = {
  banyan: '10000000-0000-4000-8000-000000000001', // real, discovery off
  shutter: '10000000-0000-4000-8000-000000000002', // real, discovery opted in, name allowed
  quiet: '10000000-0000-4000-8000-000000000003', // real, discovery off
  sample: '10000000-0000-4000-8000-000000000004', // sample, opted in (demo account's home)
  sample2: '10000000-0000-4000-8000-000000000005', // sample, opted in (people to discover)
}

/** Run fn as a signed-in user (or anon when userId is null), then reset. */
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

const rows = async (sql, params) => (await db.query(sql, params)).rows

async function denied(promise, message) {
  await assert.rejects(promise, /permission denied|row-level security|violates/i, message)
}

before(async () => {
  await db.exec(await readFile(path.join(root, 'tests/db/supabase-shim.sql'), 'utf8'))
  const dir = path.join(root, 'supabase/migrations')
  for (const file of (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort()) {
    await db.exec(await readFile(path.join(dir, file), 'utf8'))
  }

  // Seed as the database owner (bypasses RLS), like the service role would.
  for (const [name, id] of Object.entries(U)) {
    await db.query(
      `insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)`,
      [id, `${name}@example.test`, { full_name: `${name[0].toUpperCase()}${name.slice(1)} Testkumar` }],
    )
  }
  await db.exec(`
    insert into public.communities (id, slug, name, invite_code, discovery_policy, allow_name_external, is_sample) values
      ('${C.banyan}',  'banyan-grove',   'Banyan Grove',      'BANYAN01', 'off',      false, false),
      ('${C.shutter}', 'shutterbugs',    'Shutterbugs',       'SHUTTR01', 'opted_in', true,  false),
      ('${C.quiet}',   'quiet-meadows',  'Quiet Meadows',     'QUIET001', 'off',      false, false),
      ('${C.sample}',  'sample-lens',    'Sample Lens Club',  'SAMPLE01', 'opted_in', true,  true),
      ('${C.sample2}', 'sample-wheels',  'Sample Wheels',     'SAMPLE02', 'opted_in', true,  true);

    insert into public.memberships (community_id, user_id, role, discoverable_externally) values
      ('${C.banyan}',  '${U.alice}', 'admin',  false),
      ('${C.banyan}',  '${U.bob}',   'member', false),
      ('${C.shutter}', '${U.carol}', 'member', true),
      ('${C.shutter}', '${U.dave}',  'member', false),
      ('${C.quiet}',   '${U.erin}',  'member', true),
      ('${C.sample2}', '${U.sam}',   'member', true),
      ('${C.sample}',  '${U.demo}',  'member', false);

    insert into public.offerings (user_id, kind, label, visibility) values
      ('${U.bob}',   'service', 'Maths tutoring',        'community'),
      ('${U.bob}',   'skill',   'Secret hobby',          'hidden'),
      ('${U.carol}', 'service', 'Wedding photography',   'external'),
      ('${U.carol}', 'skill',   'Photo editing lessons', 'community'),
      ('${U.dave}',  'service', 'Photography',           'external'),
      ('${U.erin}',  'service', 'Photography',           'external'),
      ('${U.sam}',   'service', 'Portrait photography',  'external');

    insert into public.profile_contacts (user_id, method, value) values
      ('${U.bob}',   'whatsapp', '+91 98450 12345'),
      ('${U.carol}', 'phone',    '+91 99000 54321');
  `)
})

// --- profiles ---------------------------------------------------------------

test('a profile is created automatically on sign-up', async () => {
  const [p] = await rows(`select display_name from public.profiles where id = $1`, [U.alice])
  assert.equal(p.display_name, 'Alice Testkumar')
})

test('members see each other; outsiders see nothing of a community', async () => {
  const seen = await as(U.alice, () => rows(`select id from public.profiles`))
  const ids = seen.map((r) => r.id).sort()
  assert.deepEqual(ids, [U.alice, U.bob].sort(), 'alice sees only herself and bob')
})

test('a user cannot edit someone else\'s profile', async () => {
  await as(U.alice, async () => {
    const res = await db.query(`update public.profiles set bio = 'hacked' where id = $1`, [U.bob])
    assert.equal(res.affectedRows, 0)
  })
  const [p] = await rows(`select bio from public.profiles where id = $1`, [U.bob])
  assert.equal(p.bio, null)
})

// --- anon -------------------------------------------------------------------

test('signed-out visitors cannot read any table', async () => {
  for (const table of ['profiles', 'communities', 'memberships', 'offerings', 'requests', 'profile_contacts']) {
    await denied(as(null, () => rows(`select * from public.${table}`)), `anon read ${table}`)
  }
})

test('signed-out visitors can preview an invite, and see when it is a demo', async () => {
  const [preview] = await as(null, () => rows(`select * from public.preview_community('banyan01')`))
  assert.equal(preview.name, 'Banyan Grove')
  assert.equal(Number(preview.member_count), 2)
  const sample = await as(null, () => rows(`select * from public.preview_community('SAMPLE01')`))
  assert.equal(sample.length, 1)
  assert.equal(sample[0].is_sample, true, 'demo invites say they are demos')
  assert.equal(preview.is_sample, false)
})

test('signed-out visitors cannot join or search', async () => {
  await denied(as(null, () => rows(`select public.join_community('BANYAN01')`)))
  await denied(as(null, () => rows(`select * from public.search_people_external(array['photography'])`)))
})

// --- offerings & cross-community discovery -----------------------------------

test('hidden offerings stay private even from fellow members', async () => {
  const labels = await as(U.alice, () => rows(`select label from public.offerings`))
  assert.deepEqual(labels.map((r) => r.label), ['Maths tutoring'])
})

test('outsiders cannot read another community\'s offerings directly', async () => {
  const labels = await as(U.alice, () => rows(`select label from public.offerings where user_id = $1`, [U.carol]))
  assert.equal(labels.length, 0)
})

// Phase 4A: search_people_external() replaced search_external_people(), with
// the same two permissions plus reciprocity (the searcher's own community
// must take part). Banyan, Alice's community, has discovery off until its
// admin (Alice) turns it on.
const external = (who, term) =>
  asTrusted(who, () => rows(`select user_id, display_name, offering_label, other_offerings, community_name from public.search_people_external($1)`, [[term]]))
const setBanyan = (policy) =>
  as(U.alice, () => db.query(`update public.communities set discovery_policy = $1 where id = $2`, [policy, C.banyan]))

test('legacy external matching still enforces community permission AND member consent', async () => {
  await assert.rejects(
    as(U.alice, () => rows(`select * from public.search_people_external(array['photography'])`)),
    /permission denied/,
    'authenticated clients cannot access external profiles before the approval flow exists',
  )
  assert.deepEqual(await external(U.alice, 'photography'), [], "Alice's own community doesn't take part: she can't search others")
  await setBanyan('opted_in')
  const results = await external(U.alice, 'photography')
  const ids = results.map((r) => r.user_id)
  assert.ok(ids.includes(U.carol), 'carol: community opted in + consented')
  assert.ok(!ids.includes(U.dave), 'dave: community opted in but no consent')
  assert.ok(!ids.includes(U.erin), 'erin: consented but community discovery is off')
  assert.ok(!ids.includes(U.sam), 'sam: sample community never shows to real users')

  const carol = results.find((r) => r.user_id === U.carol)
  assert.equal(carol.display_name, 'Carol T.', 'only first name and initial')
  assert.equal(carol.community_name, 'Shutterbugs')
  assert.ok(
    !results.some((r) => r.offering_label === 'Photo editing lessons' || r.other_offerings.includes('Photo editing lessons')),
    'community-only offering not exposed',
  )
})

test('the demo account only discovers sample people in other sample communities', async () => {
  const results = await external(U.demo, 'photography')
  assert.deepEqual(results.map((r) => r.user_id), [U.sam])
})

test('withdrawing consent removes a member from external search', async () => {
  await as(U.carol, () =>
    db.query(`update public.memberships set discoverable_externally = false where user_id = $1`, [U.carol]),
  )
  const results = await external(U.alice, 'photography')
  assert.equal(results.length, 0)
  await as(U.carol, () =>
    db.query(`update public.memberships set discoverable_externally = true where user_id = $1`, [U.carol]),
  )
  await setBanyan('off')
  assert.deepEqual(await external(U.alice, 'photography'), [], 'turning the community off stops it at once')
})

test('members cannot change their own role or a community\'s sample flag', async () => {
  await denied(as(U.bob, () => db.query(`update public.memberships set role = 'admin' where user_id = $1`, [U.bob])))
  await denied(as(U.alice, () => db.query(`update public.communities set is_sample = true where id = $1`, [C.banyan])))
})

test('only admins can change community discovery settings', async () => {
  await as(U.bob, async () => {
    const res = await db.query(`update public.communities set discovery_policy = 'opted_in' where id = $1`, [C.banyan])
    assert.equal(res.affectedRows, 0)
  })
  await as(U.alice, async () => {
    const res = await db.query(`update public.communities set description = 'Our society' where id = $1`, [C.banyan])
    assert.equal(res.affectedRows, 1)
  })
})

// --- contacts & connections -------------------------------------------------

// Phase 3B: requests go through checked functions; contacts are owner-only and
// reach a connection only through connection_contacts(), when shared.
const send = (from, to, extra = {}) =>
  as(from, () =>
    rows(`select * from public.send_connection_request($1, $2, $3, $4)`, [to, extra.note ?? null, extra.community ?? null, extra.offering ?? null]),
  )

test('contact details stay hidden until a connection is accepted and the owner shares them', async () => {
  const before = await as(U.alice, () => rows(`select value from public.profile_contacts where user_id = $1`, [U.bob]))
  assert.equal(before.length, 0)

  const [req] = await send(U.alice, U.bob, { community: C.banyan })
  assert.equal(req.outcome, 'sent')
  const contacts = () => as(U.alice, () => rows(`select value from public.connection_contacts($1)`, [[U.bob]]))
  assert.equal((await contacts()).length, 0, 'pending request reveals nothing')

  await assert.rejects(
    as(U.alice, () => db.query(`select public.respond_connection_request($1, true)`, [req.request_id])),
    /not_found/,
    'sender cannot accept their own request',
  )
  await as(U.bob, () => db.query(`select public.respond_connection_request($1, true)`, [req.request_id]))

  assert.equal((await contacts()).length, 0, 'accepted, but bob has not chosen to share')
  const direct = await as(U.alice, () => rows(`select value from public.profile_contacts where user_id = $1`, [U.bob]))
  assert.equal(direct.length, 0, 'the table itself is owner-only, even for connections')

  await as(U.bob, () => db.query(`update public.profile_contacts set share_with_connections = true where user_id = $1`, [U.bob]))
  assert.equal((await contacts())[0].value, '+91 98450 12345')
})

test('connection requests only go to fellow members of your communities', async () => {
  for (const [to, why] of [[U.carol, 'externally discoverable, but cross-community requests are not part of this phase'], [U.dave, 'other community'], [U.erin, 'other community'], [U.sam, 'sample person']]) {
    await assert.rejects(send(U.alice, to), /not_available/, why)
  }
})

test('connection requests cannot be written or changed directly', async () => {
  await denied(
    as(U.alice, () => db.query(`insert into public.connection_requests (from_user, to_user) values ($1, $2)`, [U.alice, U.bob])),
    'no direct insert',
  )
  await denied(
    as(U.bob, () => db.query(`update public.connection_requests set status = 'declined' where to_user = $1`, [U.bob])),
    'no direct update',
  )
})

test('only one live connection per pair, in either direction', async () => {
  // alice → bob was accepted earlier; bob → alice must not open a second one.
  const [again] = await send(U.bob, U.alice)
  assert.equal(again.outcome, 'already_connected')
  await assert.rejects(
    db.query(`insert into public.connection_requests (from_user, to_user) values ($1, $2)`, [U.bob, U.alice]),
    /duplicate key/,
    'the unique index holds even for a direct write',
  )
})

test('connection context is always a community both people are in', async () => {
  const [row] = await rows(`select context_community_id from public.connection_requests where from_user = $1 and to_user = $2`, [U.alice, U.bob])
  assert.equal(row.context_community_id, C.banyan)
})

// --- requests & replies -----------------------------------------------------

test('requests and replies stay inside their community', async () => {
  const [request] = await as(U.alice, () =>
    rows(`insert into public.requests (community_id, author_id, title, category_slug)
          values ($1, $2, 'Maths tutor for Class 10 near Jayanagar', 'tutors') returning id`, [C.banyan, U.alice]),
  )
  await as(U.bob, () =>
    db.query(`insert into public.replies (request_id, author_id, kind, body, ext_name, ext_trade, ext_area)
              values ($1, $2, 'recommend', 'Ramesh sir is excellent', 'Ramesh', 'Maths tutor', 'Jayanagar 5th Block')`,
      [request.id, U.bob]),
  )

  const bobSees = await as(U.bob, () => rows(`select id from public.requests`))
  assert.equal(bobSees.length, 1)

  const carolRequests = await as(U.carol, () => rows(`select id from public.requests`))
  const carolReplies = await as(U.carol, () => rows(`select ext_name from public.replies`))
  assert.equal(carolRequests.length, 0, 'connected outsider still cannot see community requests')
  assert.equal(carolReplies.length, 0, 'outside contact details never leave the community')

  await denied(
    as(U.carol, () => db.query(`insert into public.replies (request_id, author_id, body) values ($1, $2, 'hi')`, [request.id, U.carol])),
    'non-member cannot reply',
  )
  await denied(
    as(U.alice, () => db.query(`insert into public.requests (community_id, author_id, title) values ($1, $2, 'Need a plumber')`, [C.shutter, U.alice])),
    'cannot post in a community you are not in',
  )
  await denied(
    as(U.alice, () => db.query(`insert into public.requests (community_id, author_id, title, status) values ($1, $2, 'Already solved?', 'solved')`, [C.banyan, U.alice])),
    'new requests start open',
  )
})

test('recommending a member requires them to be in the same community', async () => {
  const [request] = await rows(`select id from public.requests limit 1`)
  await denied(
    as(U.bob, () => db.query(`insert into public.replies (request_id, author_id, kind, body, recommended_user_id)
                              values ($1, $2, 'recommend', 'Try Carol', $3)`, [request.id, U.bob, U.carol])),
  )
})

test('helpful votes: not on your own reply, once per person', async () => {
  const [reply] = await rows(`select id from public.replies limit 1`)
  await denied(as(U.bob, () => db.query(`insert into public.helpful_votes (reply_id, user_id) values ($1, $2)`, [reply.id, U.bob])))
  await as(U.alice, () => db.query(`insert into public.helpful_votes (reply_id, user_id) values ($1, $2)`, [reply.id, U.alice]))
  await assert.rejects(
    as(U.alice, () => db.query(`insert into public.helpful_votes (reply_id, user_id) values ($1, $2)`, [reply.id, U.alice])),
    /duplicate key/,
  )
  await denied(as(U.carol, () => db.query(`insert into public.helpful_votes (reply_id, user_id) values ($1, $2)`, [reply.id, U.carol])))
})

test('marking solved only accepts a reply from the same request', async () => {
  const [request] = await rows(`select id from public.requests limit 1`)
  const [reply] = await rows(`select id from public.replies where request_id = $1`, [request.id])
  const [other] = await as(U.bob, () =>
    rows(`insert into public.requests (community_id, author_id, title) values ($1, $2, 'AC service before summer') returning id`, [C.banyan, U.bob]),
  )
  const [otherReply] = await as(U.alice, () =>
    rows(`insert into public.replies (request_id, author_id, body) values ($1, $2, 'CoolAir in 4th block') returning id`, [other.id, U.alice]),
  )
  await assert.rejects(
    as(U.alice, () => db.query(`update public.requests set status = 'solved', solved_reply_id = $1 where id = $2`, [otherReply.id, request.id])),
    /foreign key/,
  )
  await as(U.alice, () => db.query(`update public.requests set status = 'solved', solved_reply_id = $1 where id = $2`, [reply.id, request.id]))
  await as(U.bob, async () => {
    const res = await db.query(`update public.requests set title = 'edited by bob' where id = $1`, [request.id])
    assert.equal(res.affectedRows, 0, 'only the author can edit a request')
  })
})

// --- joining ----------------------------------------------------------------

test('joining by invite code works for real communities only', async () => {
  const [joined] = await as(U.erin, () => rows(`select public.join_community(' banyan01 ') as id`))
  assert.equal(joined.id, C.banyan)
  const visible = await as(U.erin, () => rows(`select id from public.requests`))
  assert.equal(visible.length, 2, 'new member sees the community\'s requests')
  await assert.rejects(as(U.erin, () => rows(`select public.join_community('SAMPLE01')`)), /demo community/)
  await assert.rejects(as(U.erin, () => rows(`select public.join_community('NOPE0000')`)), /not valid/)
  await denied(
    as(U.erin, () => db.query(`insert into public.memberships (community_id, user_id) values ($1, $2)`, [C.shutter, U.erin])),
    'memberships cannot be inserted directly',
  )
})

// --- events -----------------------------------------------------------------

test('users can record events but never read them', async () => {
  await as(U.alice, () => db.query(`insert into public.events (name, community_id) values ('request.created', $1)`, [C.banyan]))
  await denied(as(U.alice, () => rows(`select * from public.events`)))
  await denied(
    as(U.alice, () => db.query(`insert into public.events (name, user_id) values ('request.created', $1)`, [U.bob])),
    'cannot log events as someone else',
  )
  const [{ count }] = await rows(`select count(*)::int as count from public.events where user_id = $1 and name = 'request.created'`, [U.alice])
  assert.equal(count, 1)
})

// --- review fixes ------------------------------------------------------------

test('policy helpers are not exposed as public API functions', async () => {
  const exposed = await rows(
    `select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' order by 1`,
  )
  assert.deepEqual(
    exposed.map((r) => r.proname),
    [
      'block_member',
      'business_campaign_analytics',
      'cancel_join_request',
      'clear_community_roster',
      'community_hidden_content',
      'community_moderation_log',
      'community_network_familiarity',
      'community_promotion_reviews',
      'community_reports',
      'community_roster_summary',
      'connection_contacts',
      'connection_people',
      'count_pending_join_requests',
      'create_community',
      'create_guest_demo_community',
      'delete_guest_demo_communities',
      'demand_pulse',
      'demo_sample_connection_request',
      'demo_sample_connection_response',
      'demo_sample_helpful',
      'demo_sample_reply',
      'discovery_match_available',
      'eligible_home_promotions',
      'eligible_sample_home_promotions',
      'eligible_sample_search_promotions',
      'get_discovery_unlock_quote',
      'get_unlocked_discovery_profiles',
      'helped_neighbours',
      'import_community_roster',
      'invite_join_mode',
      'join_community',
      'list_community_discovery_requests',
      'list_community_roster',
      'list_discovery_destination_communities',
      'list_join_requests',
      'my_community_discovery_requests',
      'my_join_requests',
      'my_promotion_impressions_today',
      'preview_community',
      'preview_request',
      'record_promotion_click',
      'record_promotion_impression',
      'record_sample_search_promotion_impression',
      'remove_connection',
      'remove_member',
      'remove_roster_entry',
      'report_content',
      'request_to_join',
      'resolve_report',
      'respond_connection_request',
      'review_campaign_approval',
      'review_community_discovery_request',
      'review_join_request',
      'revise_community_discovery_request',
      'sample_community_directory',
      'search_discovery_communities',
      'search_knowledge',
      'search_people',
      'search_people_external',
      'send_connection_request',
      'set_content_hidden',
      'submit_community_discovery_request',
      'unblock_member',
      'unlock_community_discovery_request',
      'withdraw_connection_request',
    ],
    'only the intended RPCs live in the API-exposed schema',
  )
  await denied(
    as(null, () => rows(`select private.is_member_of($1, $2)`, [C.shutter, U.carol])),
    'signed-out visitors cannot run private helpers',
  )
})

test('hiding a request also hides its replies', async () => {
  const [request] = await rows(`select id from public.requests where author_id = $1 limit 1`, [U.alice])
  await db.query(`update public.requests set is_hidden = true where id = $1`, [request.id])
  try {
    const bobRequests = await as(U.bob, () => rows(`select id from public.requests where id = $1`, [request.id]))
    const bobReplies = await as(U.bob, () => rows(`select id from public.replies where request_id = $1`, [request.id]))
    assert.equal(bobRequests.length, 0, 'hidden request is hidden from members')
    assert.equal(bobReplies.length, 0, 'and so are its replies')
    await denied(
      as(U.bob, () => db.query(`insert into public.replies (request_id, author_id, body) values ($1, $2, 'still here?')`, [request.id, U.bob])),
      'no replying to a hidden request',
    )
    const adminSees = await as(U.alice, () => rows(`select id from public.replies where request_id = $1`, [request.id]))
    assert.ok(adminSees.length > 0, 'the author/admin can still see it')
  } finally {
    await db.query(`update public.requests set is_hidden = false where id = $1`, [request.id])
  }
})

test('schema guards: solved consistency and event size', async () => {
  const [open] = await as(U.bob, () =>
    rows(`insert into public.requests (community_id, author_id, title) values ($1, $2, 'Pest control for 2BHK') returning id, category_slug`, [C.banyan, U.bob]),
  )
  assert.equal(open.category_slug, 'other', 'category defaults to other so Pulse can count it')
  const [reply] = await as(U.alice, () =>
    rows(`insert into public.replies (request_id, author_id, body) values ($1, $2, 'HiCare did ours') returning id`, [open.id, U.alice]),
  )
  await assert.rejects(
    as(U.bob, () => db.query(`update public.requests set solved_reply_id = $1 where id = $2`, [reply.id, open.id])),
    /check constraint/,
    'an open request cannot point at a solving reply',
  )
  await assert.rejects(
    as(U.alice, () => db.query(`insert into public.events (name, props) values ('search.run', $1)`, [{ q: 'x'.repeat(5000) }])),
    /check constraint/,
  )
})
