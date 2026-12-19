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
const q = async (sql, params = []) => (await db.query(sql, params)).rows
let sequence = 0
let testQueue = Promise.resolve()

async function as(userId, fn) {
  const claims = JSON.stringify({ sub: userId, role: 'authenticated' })
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [claims])
  await db.exec('set role authenticated')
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

function serialTest(name, run) {
  test(name, () => {
    const result = testQueue.then(run)
    testQueue = result.catch(() => {})
    return result
  })
}

async function setup({ sample = false, candidateCount = 6 } = {}) {
  const n = ++sequence
  const users = {
    requester: id(910000 + n * 20),
    otherRequester: id(910001 + n * 20),
    admin: id(910002 + n * 20),
    candidates: Array.from({ length: candidateCount }, (_, i) => id(910003 + n * 20 + i)),
    additionalRequesters: Array.from({ length: 8 }, (_, i) => id(930000 + n * 20 + i)),
  }
  const communities = {
    source: id(920000 + n * 10),
    destination: id(920001 + n * 10),
    otherDestination: id(920002 + n * 10),
  }

  await asTrusted(null, async () => {
    const people = [
      ['requester', users.requester, sample],
      ['otherRequester', users.otherRequester, false],
      ['admin', users.admin, sample],
      ...users.candidates.map((userId, index) => [`candidate${index}`, userId, sample]),
      ...users.additionalRequesters.map((userId, index) => [`additionalRequester${index}`, userId, false]),
    ]
    for (const [name, userId, synthetic] of people) {
      await q(
        `insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data, is_anonymous)
         values ($1, $2, $3, $4, false)`,
        [
          userId,
          `${n}-${name}@example.test`,
          synthetic ? { sample: true } : {},
          synthetic ? { full_name: name, sample: true } : { full_name: name },
        ],
      )
      await q(`update public.profiles set discoverable = true, locality = 'Koramangala' where id = $1`, [userId])
    }

    await q(
      `insert into public.communities (id, slug, name, invite_code, locality, city, discovery_policy, is_sample)
       values ($1, $2, $3, $4, 'Koramangala', 'Bengaluru', 'opted_in', $5),
              ($6, $7, $8, $9, 'HSR Layout', 'Bengaluru', 'opted_in', $5),
              ($10, $11, $12, $13, 'Indiranagar', 'Bengaluru', 'opted_in', $5)`,
      [
        communities.source, `phase-d-${n}-source`, `Phase D source ${n}`, `PD${n}SRC`, sample,
        communities.destination, `phase-d-${n}-destination`, `Phase D destination ${n}`, `PD${n}DST`,
        communities.otherDestination, `phase-d-${n}-other`, `Phase D other ${n}`, `PD${n}OTH`,
      ],
    )

    await q(
      `insert into public.memberships (community_id, user_id, role, discoverable_externally)
       values ($1, $2, 'member', true), ($1, $3, 'member', false),
              ($4, $5, 'admin', false)`,
      [communities.source, users.requester, users.otherRequester, communities.destination, users.admin],
    )
    for (const requester of users.additionalRequesters) {
      await q(
        `insert into public.memberships (community_id, user_id, role, discoverable_externally)
         values ($1, $2, 'member', true)`,
        [communities.source, requester],
      )
    }
    for (const candidate of users.candidates) {
      await q(
        `insert into public.memberships (community_id, user_id, role, discoverable_externally)
         values ($1, $2, 'member', true)`,
        [communities.destination, candidate],
      )
    }

    if (users.candidates.length > 0) {
      await q(
        `insert into public.offerings
          (user_id, kind, label, category_slug, note, service_area, visibility, is_active)
         values ($1, 'service', 'Chartered accountant', 'other',
                 'GST bookkeeping for Bengaluru startups', 'Koramangala', 'external', true)`,
        [users.candidates[0]],
      )
    }
  })
  return { users, communities, sample }
}

async function submit(f, requester = f.users.requester, overrides = {}) {
  const values = {
    p_source: f.communities.source,
    p_destination: f.communities.destination,
    p_requirement: 'Chartered accountant for my startup',
    p_category_slug: 'other',
    p_purpose: 'I need professional help for a small business requirement.',
    p_collaboration_details: null,
    ...overrides,
  }
  return as(requester, async () => {
    const [row] = await q(
      `select public.submit_community_discovery_request($1, $2, $3, $4, $5, $6) as request_id`,
      Object.values(values),
    )
    return row.request_id
  })
}

const approve = (f, request) =>
  as(f.users.admin, async () => {
    const [row] = await q(
      `select public.review_community_discovery_request($1, 'approve', null) as status`,
      [request],
    )
    return row.status
  })

const availability = (who, request) =>
  as(who, async () => {
    const [row] = await q(`select public.discovery_match_available($1) as available`, [request])
    return row.available
  })

const familiarity = (who, request) =>
  as(who, async () => {
    const [row] = await q(`select public.community_network_familiarity($1) as familiarity`, [request])
    return row
  })

async function addAcceptedConnections(f, candidates) {
  return asTrusted(null, async () => {
    for (const candidate of candidates) {
      await q(
        `insert into public.connection_requests
          (from_user, to_user, status, responded_at, scope)
         values ($1, $2, 'accepted', now(), 'cross_community')`,
        [f.users.requester, candidate],
      )
    }
  })
}

before(async () => {
  await db.exec(await readFile(path.join(root, 'tests/db/supabase-shim.sql'), 'utf8'))
  const dir = path.join(root, 'supabase/migrations')
  for (const file of (await readdir(dir)).filter((name) => name.endsWith('.sql')).sort()) {
    await db.exec(await readFile(path.join(dir, file), 'utf8'))
  }
})

serialTest('community previews require separate consent and suppress small real groups', async () => {
  const f = await setup()
  const preview = (query = 'chartered accountant') =>
    as(f.users.requester, () => q(`select * from public.search_discovery_communities($1, $2)`, [f.communities.source, query]))
  await asTrusted(null, async () => {
    for (const candidate of f.users.candidates.slice(1, 3)) {
      await q(`insert into public.offerings (user_id, kind, label, category_slug, visibility)
        values ($1, 'service', 'Chartered accountant', 'other', 'external')`, [candidate])
    }
  })
  assert.equal((await preview()).length, 0)
  await asTrusted(null, () => q(`update public.memberships set preview_in_community_search = true
    where community_id = $1 and user_id = any($2::uuid[])`, [f.communities.destination, f.users.candidates.slice(0, 3)]))
  const rows = await preview()
  assert.equal(rows.length, 1)
  assert.equal(rows[0].community_id, f.communities.destination)
  assert.equal(rows[0].relevance, 'strong')
  assert.deepEqual(Object.keys(rows[0]).sort(), ['category', 'community_id', 'description', 'kind', 'locality', 'name', 'relevance'])
  assert.equal((await preview('pet grooming')).length, 0)
  await asTrusted(null, () => q(`update public.memberships set preview_in_community_search = false
    where community_id = $1 and user_id = $2`, [f.communities.destination, f.users.candidates[0]]))
  assert.equal((await preview()).length, 0)
})

serialTest('community previews exclude interests, hidden offerings and non-members', async () => {
  const f = await setup()
  await asTrusted(null, async () => {
    await q(`update public.memberships set preview_in_community_search = true where community_id = $1`, [f.communities.destination])
    for (const [i, candidate] of f.users.candidates.slice(1, 3).entries()) {
      await q(`insert into public.offerings (user_id, kind, label, category_slug, visibility)
        values ($1, $2, 'Chartered accountant', 'other', $3)`, [candidate, i === 0 ? 'interest' : 'service', i === 0 ? 'external' : 'hidden'])
    }
  })
  const rows = await as(f.users.requester, () => q(`select * from public.search_discovery_communities($1, $2)`, [f.communities.source, 'accountant']))
  assert.equal(rows.length, 0)
  await assert.rejects(() => as(f.users.admin, () => q(`select * from public.search_discovery_communities($1, $2)`, [f.communities.source, 'accountant'])))
})

serialTest('demo previews use synthetic visible offerings and respect realm, policy and blocks', async () => {
  const f = await setup({ sample: true, candidateCount: 1 })
  const preview = async () => (await as(f.users.requester, () =>
    q(`select * from public.search_discovery_communities($1, $2)`, [f.communities.source, 'electrician']),
  )).some((row) => row.community_id === f.communities.destination)
  await asTrusted(null, () => q(`update public.offerings set label = 'Electrical repair'
    where user_id = $1`, [f.users.candidates[0]]))
  assert.equal(await preview(), true)
  await asTrusted(null, () => q(`insert into public.member_blocks (blocker_id, blocked_id) values ($1, $2)`,
    [f.users.requester, f.users.candidates[0]]))
  assert.equal(await preview(), false)
  await asTrusted(null, async () => {
    await q(`delete from public.member_blocks where blocker_id = $1 and blocked_id = $2`, [f.users.requester, f.users.candidates[0]])
    await q(`update public.communities set discovery_policy = 'off' where id = $1`, [f.communities.destination])
  })
  assert.equal(await preview(), false)
  await asTrusted(null, async () => {
    await q(`update public.communities set discovery_policy = 'opted_in' where id = $1`, [f.communities.destination])
    await q(`update auth.users set raw_app_meta_data = '{}', raw_user_meta_data = '{}' where id = $1`, [f.users.candidates[0]])
    await q(`update public.memberships set preview_in_community_search = true where user_id = $1`, [f.users.candidates[0]])
  })
  assert.equal(await preview(), false)
  await asTrusted(null, () => q(`update public.communities set is_sample = false where id = $1`, [f.communities.destination]))
  assert.equal(await preview(), false)
})

serialTest('community previews use requester locality and enforce query limits', async () => {
  const f = await setup({ sample: true, candidateCount: 1 })
  const preview = async (query) => (await as(f.users.requester, () =>
    q(`select * from public.search_discovery_communities($1, $2)`, [f.communities.source, query]),
  )).some((row) => row.community_id === f.communities.destination)
  await asTrusted(null, () => q(`update public.profiles set locality = 'Indiranagar' where id = $1`, [f.users.requester]))
  assert.equal(await preview('accountant near me'), false)
  await asTrusted(null, () => q(`update public.offerings set service_area = 'Indiranagar' where user_id = $1`, [f.users.candidates[0]]))
  assert.equal(await preview('accountant near me'), true)
  await asTrusted(null, () => q(`insert into private.community_preview_queries (requester_id)
    select $1 from generate_series(1, 13)`, [f.users.requester]))
  await assert.rejects(() => preview('accountant'), /preview_limit_reached/)
})

serialTest('community previews rank stronger offering matches across communities', async () => {
  const f = await setup({ sample: true, candidateCount: 2 })
  await asTrusted(null, async () => {
    await q(`update public.offerings set label = 'Mathematics tutoring'
      where user_id = $1`, [f.users.candidates[0]])
    await q(`delete from public.memberships where community_id = $1 and user_id = $2`,
      [f.communities.destination, f.users.candidates[1]])
    await q(`insert into public.memberships (community_id, user_id, role, discoverable_externally)
      values ($1, $2, 'member', true)`, [f.communities.otherDestination, f.users.candidates[1]])
    await q(`insert into public.offerings (user_id, kind, label, category_slug, visibility)
      values ($1, 'service', 'Weekend mathematics tutoring', 'other', 'external')`, [f.users.candidates[1]])
  })
  const rows = await as(f.users.requester, () =>
    q(`select * from public.search_discovery_communities($1, $2)`, [f.communities.source, 'maths tutor weekend']))
  const matches = rows.filter((row) => [f.communities.destination, f.communities.otherDestination].includes(row.community_id))
  assert.deepEqual(matches.map((row) => [row.community_id, row.relevance]), [
    [f.communities.otherDestination, 'strong'], [f.communities.destination, 'partial'],
  ])
})

serialTest('matches actual provider offerings and returns only a boolean to the requester', async () => {
  const f = await setup()
  const request = await submit(f)
  assert.equal(await approve(f, request), 'approved_for_matching')

  const [match] = await asTrusted(f.users.requester, () =>
    q(`select * from private.discovery_match_candidates($1)`, [request]),
  )
  assert.equal(match.candidate_user_id, f.users.candidates[0])
  assert.match(match.match_reason, /accountant/i)
  assert.match(match.match_reason, /startup/i)

  const response = await as(f.users.requester, () =>
    q(`select public.discovery_match_available($1) as available`, [request]),
  )
  assert.deepEqual(response, [{ available: true }])
  assert.deepEqual(
    await as(f.users.requester, () => q(`select id from public.profiles where id = $1`, [match.candidate_user_id])),
    [],
    'the requester cannot read a destination candidate profile',
  )
  await assert.rejects(
    as(f.users.requester, () => q(`select * from private.discovery_match_candidates($1)`, [request])),
    /permission denied/,
  )
})

serialTest('qualifies the eight structured cross-community provider scenarios', async () => {
  const f = await setup({ candidateCount: 8 })
  const scenarios = [
    ['Video editing for college projects', 'creative', 'Video editing for college projects and student creators', 'Video editing for college projects and student creators'],
    ['Local plumber', 'home-repair', 'Plumber for home pipe and fixture repairs', 'Plumber for home pipe and fixture repairs'],
    ['Chartered accountant for startups', 'other', 'Chartered accountant and GST bookkeeping for startups', 'Chartered accountant and GST bookkeeping for startups'],
    ['Digital marketing for restaurants', 'creative', 'Digital marketing for local restaurants and cafes', 'Digital marketing for local restaurants and cafes'],
    ['Website developer for retail shops', 'tech-help', 'Website developer for local retailers', 'Website developer for local retailers'],
    ['Farm produce logistics', 'other', 'Farm produce logistics and local delivery', 'Farm produce logistics and local delivery'],
    ['Property photography', 'creative', 'Property photography and walkthroughs for brokers', 'Property photography and walkthroughs for brokers'],
    ['Food packaging and wholesale supplies', 'buy-sell', 'Food packaging and wholesale supplies', 'Food packaging and wholesale supplies'],
  ]
  assert.deepEqual(
    await asTrusted(null, () => q(`select private.discovery_query_terms('Local plumber') as terms`)),
    [{ terms: ['plumber'] }],
  )
  await asTrusted(null, () =>
    q(`delete from public.offerings where user_id = any($1::uuid[])`, [f.users.candidates]),
  )

  for (const [index, [requirement, category, label, note]] of scenarios.entries()) {
    const candidate = f.users.candidates[index]
    await asTrusted(null, () =>
      q(
        `insert into public.offerings
          (user_id, kind, label, category_slug, note, service_area, visibility, is_active)
         values ($1, 'service', $2, $3, $4, 'Koramangala', 'external', true)`,
        [candidate, label, category, note],
      ),
    )
    const request = await submit(f, f.users.additionalRequesters[index], {
      p_requirement: requirement,
      p_category_slug: category,
    })
    await approve(f, request)
    const matches = await asTrusted(f.users.additionalRequesters[index], () =>
      q(`select * from private.discovery_match_candidates($1)`, [request]),
    )
    assert.equal(matches.length, 1, requirement)
    assert.equal(matches[0].candidate_user_id, candidate, requirement)
    assert.match(matches[0].match_reason, /matches the approved need on:/, requirement)
    assert.equal(await availability(f.users.additionalRequesters[index], request), true, requirement)
  }
})

serialTest('interests, weak requests and wrong categories never qualify', async () => {
  const interestOnly = await setup({ candidateCount: 1 })
  const interestRequest = await submit(interestOnly)
  await approve(interestOnly, interestRequest)
  await asTrusted(null, () => q(
    `update public.offerings set kind = 'interest' where user_id = $1`,
    [interestOnly.users.candidates[0]],
  ))
  assert.equal(await availability(interestOnly.users.requester, interestRequest), false)

  const weak = await setup({ candidateCount: 1 })
  const weakRequest = await submit(weak, weak.users.requester, {
    p_requirement: 'Service provider',
  })
  await approve(weak, weakRequest)
  assert.equal(await availability(weak.users.requester, weakRequest), false)

  const broad = await setup({ candidateCount: 1 })
  const broadRequest = await submit(broad, broad.users.requester, {
    p_requirement: 'Creative',
    p_category_slug: 'creative',
  })
  await approve(broad, broadRequest)
  await asTrusted(null, () =>
    q(
      `update public.offerings set label = 'Creative services', category_slug = 'creative' where user_id = $1`,
      [broad.users.candidates[0]],
    ),
  )
  assert.equal(await availability(broad.users.requester, broadRequest), false)

  const wrongCategory = await setup({ candidateCount: 1 })
  const categoryRequest = await submit(wrongCategory, wrongCategory.users.requester, {
    p_category_slug: 'creative',
  })
  await approve(wrongCategory, categoryRequest)
  assert.equal(await availability(wrongCategory.users.requester, categoryRequest), false)
})

serialTest('enforces member, profile, offering and community discovery consent each time', async () => {
  const f = await setup({ candidateCount: 1 })
  const request = await submit(f)
  await approve(f, request)
  const candidate = f.users.candidates[0]

  await asTrusted(null, () => q(
    `update public.memberships set discoverable_externally = false where community_id = $1 and user_id = $2`,
    [f.communities.destination, candidate],
  ))
  assert.equal(await availability(f.users.requester, request), false)
  await asTrusted(null, () => q(
    `update public.memberships set discoverable_externally = true where community_id = $1 and user_id = $2`,
    [f.communities.destination, candidate],
  ))

  await asTrusted(null, () => q(`update public.profiles set discoverable = false where id = $1`, [candidate]))
  assert.equal(await availability(f.users.requester, request), false)
  await asTrusted(null, () => q(`update public.profiles set discoverable = true where id = $1`, [candidate]))

  await asTrusted(null, () => q(`update public.offerings set visibility = 'hidden' where user_id = $1`, [candidate]))
  assert.equal(await availability(f.users.requester, request), false)
  await asTrusted(null, () => q(`update public.offerings set visibility = 'external' where user_id = $1`, [candidate]))

  await asTrusted(null, () => q(`update public.offerings set is_active = false where user_id = $1`, [candidate]))
  assert.equal(await availability(f.users.requester, request), false)
  await asTrusted(null, () => q(`update public.offerings set is_active = true where user_id = $1`, [candidate]))

  await asTrusted(null, () =>
    q(`update public.communities set discovery_policy = 'off' where id = $1`, [f.communities.destination]),
  )
  await assert.rejects(availability(f.users.requester, request), /discovery_not_available/)
})

serialTest('rechecks request ownership, approval, expiry and revocation without exposing candidates', async () => {
  const f = await setup({ candidateCount: 1 })
  const request = await submit(f)
  await approve(f, request)

  await assert.rejects(availability(f.users.admin, request), /discovery_not_available/)
  await assert.rejects(availability(f.users.otherRequester, request), /discovery_not_available/)
  await assert.rejects(
    as(f.users.requester, () =>
      q(`select public.discovery_match_available($1)`, [id(999999)]),
    ),
    /discovery_not_available/,
  )

  await asTrusted(null, () =>
    q(
      `update public.community_discovery_requests set grant_expires_at = now() - interval '1 second' where id = $1`,
      [request],
    ),
  )
  await assert.rejects(availability(f.users.requester, request), /discovery_not_available/)

  const revoked = await setup({ candidateCount: 1 })
  const revokedRequest = await submit(revoked)
  await approve(revoked, revokedRequest)
  await as(revoked.users.admin, () =>
    q(`select public.review_community_discovery_request($1, 'revoke', null)`, [revokedRequest]),
  )
  await assert.rejects(availability(revoked.users.requester, revokedRequest), /discovery_not_available/)
})

serialTest('blocks, removal barriers and source-community membership exclude candidates', async () => {
  const f = await setup({ candidateCount: 1 })
  const request = await submit(f)
  await approve(f, request)
  const candidate = f.users.candidates[0]

  await asTrusted(null, () =>
    q(`insert into public.member_blocks (blocker_id, blocked_id) values ($1, $2)`, [candidate, f.users.requester]),
  )
  assert.equal(await availability(f.users.requester, request), false)
  await asTrusted(null, () => q(`delete from public.member_blocks where blocker_id = $1`, [candidate]))

  await asTrusted(null, () =>
    q(
      `insert into private.community_removals (community_id, user_id) values ($1, $2)`,
      [f.communities.source, candidate],
    ),
  )
  assert.equal(await availability(f.users.requester, request), false)
  await asTrusted(null, () =>
    q(`delete from private.community_removals where community_id = $1 and user_id = $2`, [
      f.communities.source, candidate,
    ]),
  )

  await asTrusted(null, () =>
    q(
      `insert into public.memberships (community_id, user_id, role, discoverable_externally)
       values ($1, $2, 'member', true)`,
      [f.communities.source, candidate],
    ),
  )
  assert.equal(await availability(f.users.requester, request), false)
})

serialTest('sample matching includes only synthetic sample profiles', async () => {
  const f = await setup({ sample: true, candidateCount: 1 })
  const request = await submit(f)
  await approve(f, request)
  const ordinaryUser = id(999000 + sequence)

  await asTrusted(null, async () => {
    await q(
      `insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data, is_anonymous)
       values ($1, 'ordinary@example.test', '{}', '{"full_name":"Ordinary member"}', false)`,
      [ordinaryUser],
    )
    await q(`update public.profiles set discoverable = true where id = $1`, [ordinaryUser])
    await q(
      `insert into public.memberships (community_id, user_id, discoverable_externally)
       values ($1, $2, true)`,
      [f.communities.destination, ordinaryUser],
    )
    await q(
      `insert into public.offerings (user_id, kind, label, category_slug, note, visibility)
       values ($1, 'service', 'Chartered accountant for startups', 'other',
               'GST accounting', 'external')`,
      [ordinaryUser],
    )
    await q(
      `update public.memberships set discoverable_externally = false
       where community_id = $1 and user_id = $2`,
      [f.communities.destination, f.users.candidates[0]],
    )
  })

  assert.equal(await availability(f.users.requester, request), false)
})

serialTest('location-sensitive requests require matching city and a provider service area', async () => {
  const f = await setup({ candidateCount: 1 })
  const candidate = f.users.candidates[0]
  const request = await submit(f, f.users.requester, {
    p_requirement: 'Local plumber near Koramangala',
    p_category_slug: 'home-repair',
  })
  await approve(f, request)

  await asTrusted(null, () =>
    q(
      `update public.offerings
          set label = 'Plumbing repairs',
              category_slug = 'home-repair',
              note = 'Plumber for home pipe and fixture repairs',
              service_area = 'HSR Layout'
        where user_id = $1`,
      [candidate],
    ),
  )
  assert.equal(await availability(f.users.requester, request), false)

  await asTrusted(null, () =>
    q(`update public.offerings set service_area = 'Koramangala' where user_id = $1`, [candidate]),
  )
  assert.equal(await availability(f.users.requester, request), true)

  await asTrusted(null, () =>
    q(`update public.communities set city = 'Mysuru' where id = $1`, [f.communities.destination]),
  )
  assert.equal(await availability(f.users.requester, request), false)
})

serialTest('Network Familiarity is consented, thresholded, private and separate from provider matching', async () => {
  const f = await setup({ candidateCount: 6 })
  const request = await submit(f)
  await approve(f, request)
  const candidates = f.users.candidates

  await addAcceptedConnections(f, candidates.slice(0, 2))
  assert.deepEqual(await familiarity(f.users.requester, request), { familiarity: null })

  await addAcceptedConnections(f, candidates.slice(2, 3))
  assert.deepEqual(await familiarity(f.users.requester, request), { familiarity: 'some' })

  await addAcceptedConnections(f, candidates.slice(3, 6))
  const result = await familiarity(f.users.requester, request)
  assert.deepEqual(result, { familiarity: 'strong' })
  assert.deepEqual(Object.keys(result), ['familiarity'])
  assert.equal(await availability(f.users.requester, request), true)

  await asTrusted(null, () =>
    q(`update public.profiles set discoverable = false where id = any($1::uuid[])`, [candidates.slice(0, 4)]),
  )
  assert.deepEqual(await familiarity(f.users.requester, request), { familiarity: null })
  await asTrusted(null, () =>
    q(`update public.profiles set discoverable = true where id = any($1::uuid[])`, [candidates.slice(0, 4)]),
  )

  await asTrusted(null, () =>
    q(`update public.offerings set is_active = false where user_id = $1`, [candidates[0]]),
  )
  assert.equal(await availability(f.users.requester, request), false)
  assert.deepEqual(await familiarity(f.users.requester, request), { familiarity: 'strong' })

  await asTrusted(null, () =>
    q(
      `update public.memberships set discoverable_externally = false
       where community_id = $1 and user_id = any($2::uuid[])`,
      [f.communities.destination, candidates.slice(0, 4)],
    ),
  )
  assert.deepEqual(await familiarity(f.users.requester, request), { familiarity: null })
})

serialTest('Network Familiarity excludes blocked, removed and non-synthetic sample members', async () => {
  const f = await setup({ sample: true, candidateCount: 3 })
  const request = await submit(f)
  await approve(f, request)
  const ordinaryUser = id(998000 + sequence)

  await asTrusted(null, async () => {
    await q(
      `insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data, is_anonymous)
       values ($1, 'ordinary-network@example.test', '{}', '{"full_name":"Ordinary member"}', false)`,
      [ordinaryUser],
    )
    await q(`update public.profiles set discoverable = true where id = $1`, [ordinaryUser])
    await q(
      `insert into public.memberships (community_id, user_id, discoverable_externally)
       values ($1, $2, true)`,
      [f.communities.destination, ordinaryUser],
    )
  })
  await addAcceptedConnections(f, [...f.users.candidates, ordinaryUser])
  assert.deepEqual(await familiarity(f.users.requester, request), { familiarity: 'some' })

  await asTrusted(null, async () => {
    await q(
      `insert into public.member_blocks (blocker_id, blocked_id)
       values ($1, $2), ($1, $3)`,
      [f.users.requester, f.users.candidates[0], f.users.candidates[1]],
    )
    await q(
      `delete from public.memberships where community_id = $1 and user_id = $2`,
      [f.communities.destination, f.users.candidates[2]],
    )
  })
  assert.deepEqual(await familiarity(f.users.requester, request), { familiarity: null })
})
