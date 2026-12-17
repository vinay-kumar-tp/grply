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

async function setup({ sample = true, withMatch = true } = {}) {
  const n = ++sequence
  const users = {
    requester: id(950000 + n * 10),
    admin: id(950001 + n * 10),
    candidate: id(950002 + n * 10),
    otherRequester: id(950003 + n * 10),
  }
  const communities = {
    source: id(960000 + n * 10),
    destination: id(960001 + n * 10),
  }

  await asTrusted(null, async () => {
    for (const [name, userId] of Object.entries(users)) {
      await q(
        `insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data, is_anonymous)
         values ($1, $2, $3, $4, false)`,
        [
          userId,
          `${n}-${name}@example.test`,
          sample ? { sample: true } : {},
          sample ? { full_name: name, sample: true } : { full_name: name },
        ],
      )
      await q(
        `update public.profiles
            set discoverable = true, headline = 'Chartered accountant', locality = 'Koramangala'
          where id = $1`,
        [userId],
      )
    }

    await q(
      `insert into public.communities (id, slug, name, invite_code, locality, city, discovery_policy, is_sample)
       values ($1, $2, $3, $4, 'Koramangala', 'Bengaluru', 'opted_in', $5),
              ($6, $7, $8, $9, 'Koramangala', 'Bengaluru', 'opted_in', $5)`,
      [
        communities.source, `phase-e-${n}-source`, `Phase E source ${n}`, `PE${n}SRC`,
        sample, communities.destination, `phase-e-${n}-destination`, `Phase E destination ${n}`, `PE${n}DST`,
      ],
    )
    await q(
      `insert into public.memberships (community_id, user_id, role, discoverable_externally)
       values ($1, $2, 'member', true), ($1, $3, 'member', true),
              ($4, $5, 'admin', false), ($4, $6, 'member', true)`,
      [communities.source, users.requester, users.otherRequester, communities.destination, users.admin, users.candidate],
    )

    if (withMatch) {
      await q(
        `insert into public.offerings
          (user_id, kind, label, category_slug, note, service_area, visibility, is_active)
         values ($1, 'service', 'Chartered accountant', 'other',
                 'GST bookkeeping for Bengaluru startups', 'Koramangala', 'external', true)`,
        [users.candidate],
      )
    } else {
      await q(
        `insert into public.offerings
          (user_id, kind, label, category_slug, note, visibility, is_active)
         values ($1, 'interest', 'Chartered accountant', 'other',
                 'Interested in Bengaluru startups', 'external', true)`,
        [users.candidate],
      )
    }

    await q(
      `insert into public.profile_contacts (user_id, method, value)
       values ($1, 'phone', '+91 98450 12345')`,
      [users.candidate],
    )
  })
  return { users, communities, sample }
}

async function submit(f, requester = f.users.requester, requirement = 'Chartered accountant for my startup') {
  return as(requester, async () => {
    const [row] = await q(
      `select public.submit_community_discovery_request($1, $2, $3, 'other', $4, null) as request_id`,
      [
        f.communities.source,
        f.communities.destination,
        requirement,
        'I need professional help for a small business requirement.',
      ],
    )
    return row.request_id
  })
}

const approve = (f, request) =>
  as(f.users.admin, () =>
    q(`select public.review_community_discovery_request($1, 'approve', null) as status`, [request]),
  )

const quote = (user, request) =>
  as(user, async () => {
    const [row] = await q(`select * from public.get_discovery_unlock_quote($1)`, [request])
    return row
  })

const unlock = (user, request) =>
  as(user, async () => {
    const [row] = await q(`select * from public.unlock_community_discovery_request($1)`, [request])
    return row
  })

const results = (user, request) =>
  as(user, () => q(`select * from public.get_unlocked_discovery_profiles($1)`, [request]))

before(async () => {
  await db.exec(await readFile(path.join(root, 'tests/db/supabase-shim.sql'), 'utf8'))
  const dir = path.join(root, 'supabase/migrations')
  for (const file of (await readdir(dir)).filter((name) => name.endsWith('.sql')).sort()) {
    await db.exec(await readFile(path.join(dir, file), 'utf8'))
  }
})

serialTest('charges once, returns only eligible profiles after unlock, and never returns contact fields', async () => {
  const f = await setup()
  const request = await submit(f)
  await approve(f, request)

  const before = await quote(f.users.requester, request)
  assert.deepEqual(
    { state: before.state, match_available: before.match_available, unlock_price: before.unlock_price, credit_balance: before.credit_balance },
    { state: 'available', match_available: true, unlock_price: 10, credit_balance: 100 },
  )
  assert.deepEqual(Object.keys(before).sort(), [
    'charged', 'credit_balance', 'match_available', 'state', 'unlock_price', 'unlocked_until',
  ])
  await assert.rejects(results(f.users.requester, request), /discovery_unlock_required/)

  const simultaneous = await as(f.users.requester, () =>
    Promise.all([
      q(`select * from public.unlock_community_discovery_request($1)`, [request]),
      q(`select * from public.unlock_community_discovery_request($1)`, [request]),
    ]),
  )
  const attempts = simultaneous.map(([row]) => row)
  assert.equal(attempts.filter((attempt) => attempt.charged).length, 1)
  const unlocked = attempts.find((attempt) => attempt.charged)
  assert.ok(unlocked)
  assert.deepEqual(
    { state: unlocked.state, unlock_price: unlocked.unlock_price, credit_balance: unlocked.credit_balance, charged: unlocked.charged },
    { state: 'unlocked', unlock_price: 10, credit_balance: 90, charged: true },
  )
  assert.ok(Date.parse(unlocked.unlocked_until) - Date.now() > 6 * 24 * 60 * 60 * 1000)
  const [entitlement] = await asTrusted(null, () =>
    q(`select requester_id, destination_community_id, expires_at from private.discovery_credit_entitlements where request_id = $1`, [
      request,
    ]),
  )
  assert.equal(entitlement.requester_id, f.users.requester)
  assert.equal(entitlement.destination_community_id, f.communities.destination)
  assert.ok(Date.parse(entitlement.expires_at) - Date.now() > 6 * 24 * 60 * 60 * 1000)
  const ledger = await asTrusted(null, () =>
    q(`select entry_type, amount from private.discovery_credit_ledger where user_id = $1 order by entry_type`, [
      f.users.requester,
    ]),
  )
  assert.deepEqual(ledger, [
    { entry_type: 'discovery_unlock', amount: -10 },
    { entry_type: 'sample_grant', amount: 100 },
  ])
  const disclosed = await results(f.users.requester, request)
  assert.equal(disclosed.length, 1)
  const [candidateOffering] = await asTrusted(null, () =>
    q(`select id from public.offerings where user_id = $1`, [f.users.candidate]),
  )
  assert.equal(disclosed[0].candidate_id, f.users.candidate)
  assert.equal(disclosed[0].offering_id, candidateOffering.id)
  assert.deepEqual(
    {
      display_name: disclosed[0].display_name,
      avatar_url: disclosed[0].avatar_url,
      headline: disclosed[0].headline,
      locality: disclosed[0].locality,
      offering_kind: disclosed[0].offering_kind,
      offering_label: disclosed[0].offering_label,
      network_familiarity: disclosed[0].network_familiarity,
    },
    {
      display_name: 'candidate',
      avatar_url: null,
      headline: 'Chartered accountant',
      locality: 'Koramangala',
      offering_kind: 'service',
      offering_label: 'Chartered accountant',
      network_familiarity: null,
    },
  )
  assert.match(disclosed[0].match_reason, /startup/i)
  assert.deepEqual(Object.keys(disclosed[0]).sort(), [
    'avatar_url', 'candidate_id', 'display_name', 'headline', 'locality', 'match_reason', 'network_familiarity',
    'offering_id', 'offering_kind', 'offering_label',
  ])
  assert.equal(JSON.stringify(disclosed).includes('+91 98450 12345'), false)

  const retry = await unlock(f.users.requester, request)
  assert.equal(retry.state, 'unlocked')
  assert.equal(retry.charged, false)
  assert.equal(retry.credit_balance, 90)
  assert.equal((await quote(f.users.requester, request)).state, 'unlocked')
})

serialTest('no matches, including interest-only records, never debit credits', async () => {
  const f = await setup({ withMatch: false })
  const request = await submit(f)
  await approve(f, request)

  const result = await unlock(f.users.requester, request)
  assert.equal(result.state, 'no_matches')
  assert.equal(result.match_available, false)
  assert.equal(result.charged, false)
  assert.equal(result.credit_balance, 100)
  await assert.rejects(results(f.users.requester, request), /discovery_unlock_required/)
  assert.equal((await quote(f.users.requester, request)).state, 'no_matches')
})

serialTest('enforces configured price, insufficient balance, and non-negative balances across requests', async () => {
  const f = await setup()
  const first = await submit(f)
  await approve(f, first)
  const second = await submit(f, f.users.requester, 'Chartered accountant for my other startup')
  await approve(f, second)

  await asTrusted(null, () => q(`update private.discovery_credit_config set unlock_price = 7 where singleton`))
  await quote(f.users.requester, first)
  await asTrusted(null, () =>
    q(`update private.discovery_credit_wallets set balance = 10 where user_id = $1`, [f.users.requester]),
  )
  assert.equal((await quote(f.users.requester, first)).unlock_price, 7)
  const concurrent = await as(f.users.requester, () =>
    Promise.all([
      q(`select * from public.unlock_community_discovery_request($1)`, [first]),
      q(`select * from public.unlock_community_discovery_request($1)`, [second]),
    ]),
  )
  const concurrentResults = concurrent.map(([row]) => row)
  assert.equal(concurrentResults.filter((result) => result.charged).length, 1)
  assert.equal(concurrentResults.filter((result) => result.state === 'insufficient_credits').length, 1)
  await asTrusted(null, () => q(`update private.discovery_credit_config set unlock_price = 10 where singleton`))

  const insufficient = await unlock(
    f.users.requester,
    concurrentResults.find((result) => result.state === 'insufficient_credits') ? second : first,
  )
  assert.equal(insufficient.state, 'insufficient_credits')
  assert.equal(insufficient.charged, false)
  assert.equal(insufficient.credit_balance, 3)
  const [wallet] = await asTrusted(null, () =>
    q(`select balance from private.discovery_credit_wallets where user_id = $1`, [f.users.requester]),
  )
  assert.equal(wallet.balance, 3)
})

serialTest('rejects wrong requesters and direct result access without an active entitlement', async () => {
  const f = await setup()
  const request = await submit(f)
  await approve(f, request)
  const otherRequest = await submit(f, f.users.requester, 'Chartered accountant for another startup')
  await approve(f, otherRequest)

  assert.equal((await quote(f.users.otherRequester, request)).state, 'grant_unavailable')
  await assert.rejects(results(f.users.otherRequester, request), /discovery_unlock_not_available/)
  assert.equal((await quote(f.users.admin, request)).state, 'grant_unavailable')
  await assert.rejects(results(f.users.admin, request), /discovery_unlock_not_available/)
  await assert.rejects(
    as(f.users.requester, () => q(`select * from private.discovery_credit_wallets`)),
    /permission denied/,
  )
  await assert.rejects(
    as(f.users.requester, () => q(`select * from private.discovery_credit_entitlements`)),
    /permission denied/,
  )
  await unlock(f.users.requester, request)
  await assert.rejects(results(f.users.requester, otherRequest), /discovery_unlock_required/)
})

serialTest('grant expiry and revocation immediately disable an existing unlock', async () => {
  const expiredGrant = await setup()
  const expiredRequest = await submit(expiredGrant)
  await approve(expiredGrant, expiredRequest)
  await unlock(expiredGrant.users.requester, expiredRequest)

  await asTrusted(null, () =>
    q(`update public.community_discovery_requests set grant_expires_at = now() - interval '1 minute' where id = $1`, [
      expiredRequest,
    ]),
  )
  assert.equal((await quote(expiredGrant.users.requester, expiredRequest)).state, 'grant_unavailable')
  await assert.rejects(results(expiredGrant.users.requester, expiredRequest), /discovery_unlock_not_available/)

  const revoked = await setup()
  const revokedRequest = await submit(revoked)
  await approve(revoked, revokedRequest)
  await unlock(revoked.users.requester, revokedRequest)
  await as(revoked.users.admin, () =>
    q(`select public.review_community_discovery_request($1, 'revoke', null)`, [revokedRequest]),
  )
  assert.equal((await quote(revoked.users.requester, revokedRequest)).state, 'grant_unavailable')
  await assert.rejects(results(revoked.users.requester, revokedRequest), /discovery_unlock_not_available/)
})

serialTest('expired entitlements can be renewed, and opt-out or blocks remove profiles on the next read', async () => {
  const expired = await setup()
  const request = await submit(expired)
  await approve(expired, request)
  await unlock(expired.users.requester, request)
  await asTrusted(null, () =>
    q(`update private.discovery_credit_entitlements set expires_at = now() - interval '1 second' where request_id = $1`, [
      request,
    ]),
  )
  assert.equal((await quote(expired.users.requester, request)).state, 'entitlement_expired')
  await assert.rejects(results(expired.users.requester, request), /discovery_unlock_required/)
  const renewed = await unlock(expired.users.requester, request)
  assert.equal(renewed.state, 'unlocked')
  assert.equal(renewed.charged, true)
  assert.equal(renewed.credit_balance, 80)

  const optedOut = await setup()
  const optedOutRequest = await submit(optedOut)
  await approve(optedOut, optedOutRequest)
  await unlock(optedOut.users.requester, optedOutRequest)
  await asTrusted(null, () =>
    q(`update public.memberships set discoverable_externally = false where community_id = $1 and user_id = $2`, [
      optedOut.communities.destination,
      optedOut.users.candidate,
    ]),
  )
  assert.deepEqual(await results(optedOut.users.requester, optedOutRequest), [])
  assert.equal((await quote(optedOut.users.requester, optedOutRequest)).state, 'no_longer_available')

  const blocked = await setup()
  const blockedRequest = await submit(blocked)
  await approve(blocked, blockedRequest)
  await unlock(blocked.users.requester, blockedRequest)
  await asTrusted(null, () =>
    q(`insert into public.member_blocks (blocker_id, blocked_id) values ($1, $2)`, [
      blocked.users.candidate,
      blocked.users.requester,
    ]),
  )
  assert.deepEqual(await results(blocked.users.requester, blockedRequest), [])
  assert.equal((await quote(blocked.users.requester, blockedRequest)).state, 'no_longer_available')
})

serialTest('sample credits are unavailable to real accounts and public result RPCs reveal no candidates before unlock', async () => {
  const real = await setup({ sample: false })
  const realRequest = await submit(real)
  await approve(real, realRequest)
  assert.equal((await quote(real.users.requester, realRequest)).state, 'demo_only')
  assert.deepEqual(
    await asTrusted(null, () =>
      q(`select user_id from private.discovery_credit_wallets where user_id = $1`, [real.users.requester]),
    ),
    [],
  )

  const sample = await setup()
  const request = await submit(sample)
  await approve(sample, request)
  const availability = await as(sample.users.requester, () =>
    q(`select public.discovery_match_available($1) as available`, [request]),
  )
  assert.deepEqual(availability, [{ available: true }])
  await assert.rejects(results(sample.users.requester, request), /discovery_unlock_required/)
  await assert.rejects(
    as(sample.users.admin, () => q(`select * from public.get_unlocked_discovery_profiles($1)`, [request])),
    /discovery_unlock_not_available/,
  )
})
