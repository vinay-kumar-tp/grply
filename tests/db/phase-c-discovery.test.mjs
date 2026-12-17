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

const q = async (sql, params = []) => (await db.query(sql, params)).rows
let sequence = 0
let testQueue = Promise.resolve()

function serialTest(name, run) {
  test(name, () => {
    const result = testQueue.then(run)
    testQueue = result.catch(() => {})
    return result
  })
}

async function setup({ sample = false, destinations = 6 } = {}) {
  const n = ++sequence
  const users = {
    requester: id(700000 + n * 10),
    otherRequester: id(700001 + n * 10),
    adminA: id(700002 + n * 10),
    adminB: id(700003 + n * 10),
    candidate: id(700004 + n * 10),
  }
  const communities = {
    source: id(800000 + n * 20),
    destinations: Array.from({ length: destinations }, (_, i) => id(800001 + n * 20 + i)),
  }

  await asTrusted(null, async () => {
    for (const [name, userId] of Object.entries(users)) {
      const isGuest = sample && (name === 'requester' || name === 'otherRequester')
      await q(
        `insert into auth.users (id, email, raw_user_meta_data, is_anonymous)
         values ($1, $2, $3, $4)`,
        [userId, isGuest ? null : `${n}-${name}@example.test`, { full_name: `${name} Requester` }, isGuest],
      )
      await q(`update public.profiles set discoverable = true where id = $1`, [userId])
    }

    await q(
      `insert into public.communities (id, slug, name, invite_code, discovery_policy, is_sample)
       values ($1, $2, $3, $4, 'opted_in', ${sample ? 'true' : 'false'})`,
      [communities.source, `phase-c-${n}-source`, `Source ${n}`, `PC${String(n).padStart(4, '0')}00`],
    )
    const [sourceRealm] = await q(`select is_sample from public.communities where id = $1`, [communities.source])
    assert.equal(sourceRealm.is_sample, sample, `setup ${n} source realm`)
    for (const [i, communityId] of communities.destinations.entries()) {
      await q(
        `insert into public.communities (id, slug, name, invite_code, discovery_policy, is_sample)
         values ($1, $2, $3, $4, 'opted_in', ${sample ? 'true' : 'false'})`,
        [communityId, `phase-c-${n}-dest-${i}`, `Destination ${n}-${i}`, `PC${String(n).padStart(4, '0')}${String(i + 1).padStart(2, '0')}`],
      )
      if (sample) {
        await q(
          `insert into private.sample_community_catalog (community_id, category) values ($1, 'Professional')`,
          [communityId],
        )
      }
    }

    const memberships = [
      [communities.source, users.requester, 'member', true],
      [communities.source, users.otherRequester, 'member', false],
      [communities.destinations[0], users.adminA, 'admin', false],
      [communities.destinations[0], users.candidate, 'member', true],
      ...(communities.destinations[1] ? [[communities.destinations[1], users.adminB, 'admin', false]] : []),
      ...communities.destinations.slice(2).map((communityId) => [communityId, users.adminA, 'admin', false]),
    ]
    for (const [communityId, userId, role, discoverable] of memberships) {
      await q(
        `insert into public.memberships (community_id, user_id, role, discoverable_externally)
         values ($1, $2, $3, $4)`,
        [communityId, userId, role, discoverable],
      )
    }
    await q(
      `insert into public.offerings (user_id, kind, label, visibility)
       values ($1, 'service', 'Chartered accountant', 'external')`,
      [users.candidate],
    )
  })

  return { users, communities, sample }
}

async function submit(who, f, destination = f.communities.destinations[0], overrides = {}) {
  const values = {
    p_source: f.communities.source,
    p_destination: destination,
    p_requirement: 'Chartered accountant for my startup',
    p_category_slug: 'other',
    p_purpose: 'I need help with a small business tax filing.',
    p_collaboration_details: null,
    ...overrides,
  }
  return as(who, async () => {
    const [row] = await q(
      `select public.submit_community_discovery_request(
        $1, $2, $3, $4, $5, $6
      ) as request_id`,
      Object.values(values),
    )
    return row.request_id
  })
}

const review = (who, request, decision, note = null) =>
  as(who, async () => {
    const [row] = await q(
      `select public.review_community_discovery_request($1, $2, $3) as status`,
      [request, decision, note],
    )
    return row.status
  })

const myRequests = (who) => as(who, () => q(`select * from public.my_community_discovery_requests()`))

async function grantIsActive(who, request, f, overrides = {}) {
  const values = {
    p_request: request,
    p_requester: f.users.requester,
    p_source: f.communities.source,
    p_destination: f.communities.destinations[0],
    p_requirement: 'Chartered accountant for my startup',
    p_category_slug: 'other',
    ...overrides,
  }
  return asTrusted(who, async () => {
    const [row] = await q(
      `select private.can_use_community_discovery_grant($1, $2, $3, $4, $5, $6) as allowed`,
      Object.values(values),
    )
    return row.allowed
  })
}

before(async () => {
  await db.exec(await readFile(path.join(root, 'tests/db/supabase-shim.sql'), 'utf8'))
  const dir = path.join(root, 'supabase/migrations')
  for (const file of (await readdir(dir)).filter((name) => name.endsWith('.sql')).sort()) {
    await db.exec(await readFile(path.join(dir, file), 'utf8'))
  }
})

serialTest('submission validates membership, category, request details and listed destinations', async () => {
  const f = await setup()
  const request = await submit(f.users.requester, f)
  assert.ok(request)
  assert.equal((await myRequests(f.users.requester)).length, 1)

  await assert.rejects(
    submit(f.users.requester, f, f.communities.destinations[1], { p_purpose: 'short' }),
    /invalid_request_details/,
  )
  await assert.rejects(
    submit(f.users.requester, f, f.communities.destinations[1], { p_category_slug: 'not-a-category' }),
    /invalid_category/,
  )
  await assert.rejects(
    submit(f.users.requester, f, f.communities.destinations[1], { p_purpose: 'Please call me at +91 9876543210.' }),
    /request_contact_details/,
  )
  await assert.rejects(submit(f.users.requester, f), /duplicate_pending_request/)
  await assert.rejects(submit(f.users.otherRequester, f, id(899999)), /destination_not_available/)

  const destinations = await as(f.users.requester, () =>
    q(`select community_id from public.list_discovery_destination_communities($1)`, [f.communities.source]),
  )
  assert.deepEqual(destinations.map((row) => row.community_id).sort(), f.communities.destinations.sort())
})

serialTest('requesters and destination admins are isolated; the queue contains no candidate identities', async () => {
  const f = await setup()
  const requestA = await submit(f.users.requester, f, f.communities.destinations[0])
  const requestB = await submit(f.users.otherRequester, f, f.communities.destinations[1])

  assert.deepEqual((await myRequests(f.users.requester)).map((row) => row.request_id), [requestA])
  assert.deepEqual((await myRequests(f.users.otherRequester)).map((row) => row.request_id), [requestB])
  assert.deepEqual(
    (await as(f.users.adminA, () =>
      q(`select * from public.list_community_discovery_requests($1)`, [f.communities.destinations[0]]),
    )).map((row) => row.request_id),
    [requestA],
  )
  await assert.rejects(
    as(f.users.adminA, () =>
      q(`select * from public.list_community_discovery_requests($1)`, [f.communities.destinations[1]]),
    ),
    /not_authorized/,
  )

  const queue = await as(f.users.adminA, () =>
    q(`select * from public.list_community_discovery_requests($1)`, [f.communities.destinations[0]]),
  )
  assert.equal(queue[0].requester_display_name, 'requester Requester')
  assert.ok(!Object.keys(queue[0]).some((key) => /email|phone|contact|candidate|member_id/i.test(key)))
  assert.ok(!JSON.stringify(queue).includes(f.users.candidate))
  assert.deepEqual(
    (await as(f.users.adminA, () =>
      q(`select id from public.community_discovery_requests where destination_community_id = $1`, [
        f.communities.destinations[1],
      ]),
    )),
    [],
  )
})

serialTest('admins can clarify, reject or offer the existing invitation without auto-joining', async () => {
  const f = await setup()
  const request = await submit(f.users.requester, f)
  assert.equal(
    await review(f.users.adminA, request, 'clarify', 'Please explain the intended collaboration.'),
    'clarification_requested',
  )
  await assert.rejects(review(f.users.adminA, request, 'clarify', 'Email me at vinay@example.test.'), /response_contact_details/)
  assert.equal((await myRequests(f.users.requester))[0].status, 'clarification_requested')
  assert.equal(
    (
      await as(f.users.requester, () =>
        q(
          `select public.revise_community_discovery_request($1, $2, $3, $4, $5) as id`,
          [request, 'Updated chartered accountant need', 'other', 'I need help with my annual accounts.', null],
        ),
      )
    )[0].id,
    request,
  )
  assert.equal((await myRequests(f.users.requester))[0].status, 'pending')
  assert.equal(await review(f.users.adminA, request, 'reject', 'No suitable scope right now.'), 'rejected')

  const invitationRequest = await submit(f.users.requester, f)
  assert.equal(await review(f.users.adminA, invitationRequest, 'invite', 'You are welcome to join.'), 'invitation_offered')
  const invitation = (await myRequests(f.users.requester))[0]
  assert.equal(invitation.destination_invite_code, `PC${String(sequence).padStart(4, '0')}01`)
  assert.equal(
    (await q(`select 1 from public.memberships where community_id = $1 and user_id = $2`, [
      f.communities.destinations[0],
      f.users.requester,
    ])).length,
    0,
  )
  const joined = await as(f.users.requester, async () => {
    const [row] = await q(`select public.join_community($1) as community_id`, [invitation.destination_invite_code])
    return row.community_id
  })
  assert.equal(joined, f.communities.destinations[0])
})

serialTest('approval is a seven-day exact-scope grant and revocation immediately invalidates it', async () => {
  const f = await setup()
  const request = await submit(f.users.requester, f)
  assert.equal(await review(f.users.adminA, request, 'approve'), 'approved_for_matching')
  const [approved] = await myRequests(f.users.requester)
  assert.equal(approved.status, 'approved_for_matching')
  assert.ok(Date.parse(approved.grant_expires_at) - Date.now() > 6 * 24 * 60 * 60 * 1000)
  assert.equal(await grantIsActive(f.users.requester, request, f), true)
  assert.equal(
    await grantIsActive(f.users.requester, request, f, { p_requirement: 'A different need' }),
    false,
  )
  assert.equal(await grantIsActive(f.users.requester, request, f, { p_destination: f.communities.destinations[1] }), false)
  await as(f.users.adminA, () =>
    q(`update public.communities set discovery_policy = 'off' where id = $1`, [f.communities.destinations[0]]),
  )
  assert.equal(await grantIsActive(f.users.requester, request, f), false)
  await as(f.users.adminA, () =>
    q(`update public.communities set discovery_policy = 'opted_in' where id = $1`, [f.communities.destinations[0]]),
  )
  assert.equal(await grantIsActive(f.users.requester, request, f), true)
  await asTrusted(null, () =>
    q(`delete from public.memberships where community_id = $1 and user_id = $2`, [
      f.communities.source,
      f.users.requester,
    ]),
  )
  assert.equal(await grantIsActive(f.users.requester, request, f), false)
  await asTrusted(null, () =>
    q(`insert into public.memberships (community_id, user_id) values ($1, $2)`, [
      f.communities.source,
      f.users.requester,
    ]),
  )
  assert.equal(await grantIsActive(f.users.requester, request, f), true)
  await assert.rejects(
    as(f.users.requester, () =>
      q(`select private.can_use_community_discovery_grant($1, $2, $3, $4, $5, $6)`, [
        request,
        f.users.requester,
        f.communities.source,
        f.communities.destinations[0],
        'Chartered accountant for my startup',
        'other',
      ]),
    ),
    /permission denied/,
  )
  assert.equal(await review(f.users.adminA, request, 'revoke', 'The permission is no longer needed.'), 'revoked')
  assert.equal(await grantIsActive(f.users.requester, request, f), false)
})

serialTest('expired grants stop working and are materialized as expired in requester status', async () => {
  const f = await setup()
  const request = await submit(f.users.requester, f)
  await review(f.users.adminA, request, 'approve')
  await asTrusted(null, () =>
    q(`update public.community_discovery_requests set grant_expires_at = now() - interval '1 minute' where id = $1`, [
      request,
    ]),
  )
  assert.equal(await grantIsActive(f.users.requester, request, f), false)
  assert.equal((await myRequests(f.users.requester))[0].status, 'expired')
})

serialTest('approval does not grant feed, directory, private request or direct connection access', async () => {
  const f = await setup()
  const request = await submit(f.users.requester, f)
  await review(f.users.adminA, request, 'approve')

  assert.deepEqual(
    await as(f.users.requester, () =>
      q(`select id from public.communities where id = $1`, [f.communities.destinations[0]]),
    ),
    [],
  )
  assert.deepEqual(
    await as(f.users.requester, () => q(`select id from public.profiles where id = $1`, [f.users.candidate])),
    [],
  )
  assert.deepEqual(
    await as(f.users.requester, () => q(`select id from public.offerings where user_id = $1`, [f.users.candidate])),
    [],
  )
  assert.deepEqual(
    await as(f.users.requester, () => q(`select id from public.requests where community_id = $1`, [f.communities.destinations[0]])),
    [],
  )
  await assert.rejects(
    as(f.users.requester, () =>
      q(`select * from public.search_people_external(array['accountant']::text[], 10)`),
    ),
    /permission denied/,
  )
  await assert.rejects(
    as(f.users.requester, () =>
      q(`select * from public.send_connection_request($1, null, null, null)`, [f.users.candidate]),
    ),
    /cross_community_approval_required/,
  )
})

serialTest('rate limits requests and prevents unauthorized writes and self-approval', async () => {
  const f = await setup({ destinations: 6 })
  for (const destination of f.communities.destinations.slice(0, 5)) {
    await submit(f.users.requester, f, destination)
  }
  await assert.rejects(submit(f.users.requester, f, f.communities.destinations[5]), /request_limit_reached/)
  await assert.rejects(
    as(f.users.requester, () =>
      q(`insert into public.community_discovery_requests (requester_id, source_community_id, destination_community_id, requirement, category_slug, purpose) values ($1, $2, $3, 'Need', 'other', 'Purpose text is long enough')`, [
        f.users.requester,
        f.communities.source,
        f.communities.destinations[0],
      ]),
    ),
    /permission denied/,
  )

  const selfRequest = id(900000 + sequence)
  await asTrusted(null, () =>
    q(
      `insert into public.community_discovery_requests
       (id, requester_id, source_community_id, destination_community_id, requirement, category_slug, purpose)
       values ($1, $2, $3, $4, 'Test self approval', 'other', 'Purpose text is long enough')`,
      [selfRequest, f.users.adminA, f.communities.source, f.communities.destinations[0]],
    ),
  )
  await assert.rejects(review(f.users.adminA, selfRequest, 'approve'), /not_authorized/)
  await assert.rejects(review(f.users.adminB, selfRequest, 'approve'), /not_authorized/)
})

serialTest('sample requests stay inside the sample realm and an admin block hides the request', async () => {
  const sample = await setup({ sample: true, destinations: 1 })
  const real = await setup({ destinations: 1 })
  const sampleChoices = await as(sample.users.requester, () =>
    q(`select community_id from public.list_discovery_destination_communities($1)`, [sample.communities.source]),
  )
  const sampleFlags = await asTrusted(null, () =>
    q(`select id, is_sample from public.communities where id = any($1::uuid[])`, [
      [sample.communities.source, ...sampleChoices.map((row) => row.community_id)],
    ]),
  )
  assert.deepEqual(sampleFlags.map((row) => row.is_sample), Array(sampleFlags.length).fill(true), JSON.stringify(sampleFlags))
  assert.ok(sampleChoices.some((row) => row.community_id === sample.communities.destinations[0]))
  assert.ok(!sampleChoices.some((row) => row.community_id === real.communities.destinations[0]))
  const realChoices = await as(real.users.requester, () =>
    q(`select community_id from public.list_discovery_destination_communities($1)`, [real.communities.source]),
  )
  const realFlags = await asTrusted(null, () =>
    q(`select id, is_sample from public.communities where id = any($1::uuid[])`, [
      [real.communities.source, ...realChoices.map((row) => row.community_id)],
    ]),
  )
  assert.deepEqual(realFlags.map((row) => row.is_sample), Array(realFlags.length).fill(false), JSON.stringify(realFlags))
  assert.ok(realChoices.some((row) => row.community_id === real.communities.destinations[0]))
  assert.ok(!realChoices.some((row) => row.community_id === sample.communities.destinations[0]))
  await assert.rejects(
    submit(sample.users.requester, sample, real.communities.destinations[0]),
    /destination_not_available/,
  )
  await assert.rejects(
    submit(real.users.requester, real, sample.communities.destinations[0]),
    /destination_not_available/,
  )

  const request = await submit(sample.users.requester, sample)
  assert.equal(await review(sample.users.adminA, request, 'approve'), 'approved_for_matching')
  assert.equal(await grantIsActive(sample.users.requester, request, sample), true)
  await assert.rejects(
    as(real.users.adminA, () =>
      q(`select * from public.list_community_discovery_requests($1)`, [sample.communities.destinations[0]]),
    ),
    /not_authorized/,
  )

  await asTrusted(null, () =>
    q(`insert into public.member_blocks (blocker_id, blocked_id) values ($1, $2)`, [
      sample.users.adminA,
      sample.users.requester,
    ]),
  )
  assert.deepEqual(
    await as(sample.users.adminA, () =>
      q(`select * from public.list_community_discovery_requests($1)`, [sample.communities.destinations[0]]),
    ),
    [],
  )
  await assert.rejects(review(sample.users.adminA, request, 'revoke'), /not_authorized/)
})
