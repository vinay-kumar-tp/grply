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
const guest = id(900001)
const realUser = id(900002)
const q = async (sql, params = []) => (await db.query(sql, params)).rows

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
async function snapshot() {
  return (await q(`
    select
      (select count(*) from public.communities where is_sample) as communities,
      (select count(*) from public.memberships m join public.communities c on c.id = m.community_id where c.is_sample) as memberships,
      (select count(*) from auth.users where raw_app_meta_data ->> 'sample' = 'true') as sample_users,
      (select count(*) from public.offerings o join auth.users u on u.id = o.user_id where u.raw_app_meta_data ->> 'sample' = 'true') as sample_offerings,
      (select count(*) from public.community_promotion_configs p join public.communities c on c.id = p.community_id where c.is_sample) as promotion_configs
  `))[0]
}

before(async () => {
  await db.exec(await readFile(path.join(root, 'tests/db/supabase-shim.sql'), 'utf8'))
  await db.exec(`
    alter table auth.users
      add column instance_id uuid,
      add column aud text,
      add column role text,
      add column email_confirmed_at timestamptz,
      add column updated_at timestamptz,
      add column confirmation_token text,
      add column recovery_token text,
      add column email_change_token_new text,
      add column email_change text;
  `)
  const migrations = path.join(root, 'supabase/migrations')
  for (const file of (await readdir(migrations)).filter((name) => name.endsWith('.sql')).sort()) {
    await db.exec(await readFile(path.join(migrations, file), 'utf8'))
  }

  await db.exec(await readFile(path.join(root, 'supabase/seed.sql'), 'utf8'))
  const seed = await readFile(path.join(root, 'supabase/seed_ecosystem.sql'), 'utf8')
  await db.exec(seed)
  const firstSnapshot = await snapshot()
  await db.exec(seed)
  assert.deepEqual(await snapshot(), firstSnapshot, 're-running the ecosystem seed must not duplicate data')

  await db.query(
    `insert into auth.users (id, email, raw_user_meta_data, is_anonymous) values
      ($1, null, '{"full_name":"Demo Guest"}', true),
      ($2, 'real@example.test', '{"full_name":"Real User"}', false)`,
    [guest, realUser],
  )
  await as(guest, () => q(`select public.join_community('BANYANDEMO')`))
})

test('creates exactly 40 sample communities with varied member populations', async () => {
  const communities = await q(`
    select c.id, c.name, sc.category,
      count(m.user_id) filter (where u.raw_app_meta_data ->> 'sample' = 'true')::int as member_count
    from public.communities c
    join private.sample_community_catalog sc on sc.community_id = c.id
    left join public.memberships m on m.community_id = c.id
    left join auth.users u on u.id = m.user_id
    where c.is_sample
    group by c.id, sc.category
    order by c.name
  `)
  assert.equal(communities.length, 40)
  assert.equal(new Set(communities.map((community) => community.category)).size, 30)
  assert.ok(communities.every((community) => community.member_count >= 30 && community.member_count <= 90))
  assert.ok(new Set(communities.map((community) => community.member_count)).size > 1)
  assert.ok(communities.every((community) => community.category))

  const primaryNames = new Set([
    'Banyan Grove Apartments',
    'Real Estate Brokers and Builders Network',
    'PG and Hostel Owners Association',
    'Construction, Architecture and Interiors',
    'Home Maintenance and Repair Services',
    'Healthcare Clinics and Practitioners',
    'Pharmacy and Health Retail Network',
    'Fitness Trainers and Sports Communities',
    'Tutors and Education Professionals',
    'Bengaluru Campus Builders',
    'Software Developers and IT Professionals',
    'AI and Data Science Professionals',
    'Cybersecurity Professionals and Consultants',
    'Product Designers and UX Professionals',
    'Video Editors and Content Creators',
    'Weekend Shutterbugs',
    'Digital Marketing and Advertising',
    'Legal Professionals and Advisors',
    'Chartered Accountants and Tax Professionals',
    'Indiranagar Founders & Makers',
    'Investors and Business Networking',
    'Fashion and Apparel Retailers',
    'Footwear and Accessories Retailers',
    'Grocery and FMCG Retailers',
    'Tiffin Services and Home Food Businesses',
    'Restaurants and Cafes',
    'Bengaluru Two-Wheeler Exchange',
    'Secondhand Goods and Resale Marketplace',
    'Logistics and Delivery Services',
    'Agriculture, Dairy and Agritech',
  ])
  const additionalParents = new Map([
    ['Whitefield Apartment Residents Network', 'Banyan Grove Apartments'],
    ['HSR Layout Apartment Communities', 'Banyan Grove Apartments'],
    ['North Bengaluru Real Estate Professionals', 'Real Estate Brokers and Builders Network'],
    ['Bengaluru College-Corridor PG and Hostels', 'PG and Hostel Owners Association'],
    ['South Bengaluru Home Services Network', 'Home Maintenance and Repair Services'],
    ['Software Freelancers and Cloud Developers', 'Software Developers and IT Professionals'],
    ['AI/ML Builders and Applied AI Startups', 'AI and Data Science Professionals'],
    ['Bengaluru YouTubers and Video Production', 'Video Editors and Content Creators'],
    ['Retailers, Wholesalers and Distributors Network', 'Grocery and FMCG Retailers'],
    ['Cloud Kitchens and Food Entrepreneurs', 'Tiffin Services and Home Food Businesses'],
  ])
  const byName = new Map(communities.map((community) => [community.name, community]))
  const primary = communities.filter((community) => primaryNames.has(community.name))
  assert.equal(primary.length, 30)
  assert.equal(new Set(primary.map((community) => community.category)).size, 30)
  assert.equal(additionalParents.size, 10)
  assert.equal(communities.length - primary.length, 10)
  for (const [additionalName, parentName] of additionalParents) {
    assert.equal(byName.get(additionalName)?.category, byName.get(parentName)?.category, `${additionalName} stays in its parent domain`)
  }

  const anchors = await q(`
    select id, name, invite_code from public.communities
    where id in ($1, $2, $3, $4, $5)
    order by id
  `, [
    '5a000000-0000-4000-8000-000000000001',
    '5a000000-0000-4000-8000-000000000002',
    '5a000000-0000-4000-8000-000000000003',
    '5a000000-0000-4000-8000-000000000004',
    '5a000000-0000-4000-8000-000000000005',
  ])
  assert.deepEqual(anchors.map(({ name, invite_code }) => [name, invite_code]), [
    ['Banyan Grove Apartments', 'BANYANDEMO'],
    ['Bengaluru Two-Wheeler Exchange', 'WHEELSDEMO'],
    ['Weekend Shutterbugs', 'SHUTTERDEMO'],
    ['Bengaluru Campus Builders', 'CAMPUSDEMO'],
    ['Indiranagar Founders & Makers', 'FOUNDERDEMO'],
  ])
})

test('sample members have complete profiles, explicit interests, and structured offers', async () => {
  const violations = await q(`
    with sample_members as (
      select distinct m.user_id
      from public.memberships m
      join public.communities c on c.id = m.community_id
      join auth.users u on u.id = m.user_id
      where c.is_sample
        and u.raw_app_meta_data ->> 'sample' = 'true'
    ), offering_counts as (
      select sm.user_id,
        count(*) filter (where o.kind <> 'interest')::int as structured_offers,
        count(*) filter (where o.kind = 'interest')::int as interests
      from sample_members sm
      left join public.offerings o on o.user_id = sm.user_id and o.is_active
      group by sm.user_id
    )
    select p.id, p.headline, p.bio, p.locality, oc.structured_offers, oc.interests
    from sample_members sm
    join public.profiles p on p.id = sm.user_id
    join offering_counts oc on oc.user_id = sm.user_id
    where p.display_name is null or p.headline is null or p.bio is null or p.locality is null
      or oc.structured_offers < 2 or oc.interests < 3 or oc.interests > 6
  `)
  assert.deepEqual(violations, [])

  const externalInterests = await q(`
    select o.id from public.offerings o
    join auth.users u on u.id = o.user_id
    where u.raw_app_meta_data ->> 'sample' = 'true'
      and o.kind = 'interest'
      and (o.visibility = 'external' or o.category_slug is not null)
  `)
  assert.deepEqual(externalInterests, [], 'interests remain community-only and are not categorized as provider offers')

  const sampleUsers = await q(`
    select count(*)::int as profiles,
      count(*) filter (where email not like '%@sample.grply.invalid')::int as invalid_emails,
      count(distinct left(p.bio, 12))::int as bio_openings
    from auth.users u
    join public.profiles p on p.id = u.id
    where u.raw_app_meta_data ->> 'sample' = 'true'
      and exists (
        select 1 from public.memberships m
        join public.communities c on c.id = m.community_id
        where m.user_id = u.id and c.is_sample
      )
  `)
  assert.ok(sampleUsers[0].profiles < 2000, 'the deterministic population stays compact')
  assert.equal(sampleUsers[0].invalid_emails, 0)
  assert.ok(sampleUsers[0].bio_openings >= 4, 'generated sample bios use varied templates')

  const realMembers = await q(`
    select m.user_id
    from public.memberships m
    join public.communities c on c.id = m.community_id
    join auth.users u on u.id = m.user_id
    where c.is_sample and not u.is_anonymous
      and coalesce(u.raw_app_meta_data ->> 'sample', 'false') <> 'true'
  `)
  assert.deepEqual(realMembers, [], 'real accounts never join the sample ecosystem')

  const missingSampleConsent = await q(`
    select m.user_id
    from public.memberships m
    join public.communities c on c.id = m.community_id
    join auth.users u on u.id = m.user_id
    join public.profiles p on p.id = m.user_id
    where c.is_sample and u.raw_app_meta_data ->> 'sample' = 'true'
      and (not m.discoverable_externally or not p.discoverable)
  `)
  assert.deepEqual(missingSampleConsent, [], 'external discovery eligibility is enabled only for sample members')
})

test('sample directory is guest-only and does not expose sample metadata to real accounts', async () => {
  const directory = await as(guest, () => q(`select * from public.sample_community_directory(null, null)`))
  assert.equal(directory.length, 40)
  const banyan = directory.find((community) => community.invite_code === 'BANYANDEMO')
  const sampleMemberCount = Number((await q(`
    select count(*) as count
    from public.memberships m
    join auth.users u on u.id = m.user_id
    where m.community_id = $1 and u.raw_app_meta_data ->> 'sample' = 'true'
  `, [banyan.community_id]))[0].count)
  assert.equal(Number(banyan.member_count), sampleMemberCount, 'guest memberships are not reported as sample members')

  const realDirectory = await as(realUser, () => q(`select * from public.sample_community_directory(null, null)`))
  assert.deepEqual(realDirectory, [])
  await assert.rejects(
    as(realUser, () => q(`select * from private.sample_community_catalog`)),
    /permission denied/,
    'catalog metadata is not directly readable',
  )

  await assert.rejects(as(null, () => q(`select * from public.sample_community_directory(null, null)`)), /permission denied/)

  const filtered = await as(guest, () => q(
    `select name from public.sample_community_directory($1, $2)`,
    ['photography', 'Photography'],
  ))
  assert.deepEqual(filtered.map((row) => row.name), ['Weekend Shutterbugs'])
})

test('eight demo searches have matching sample interests and provider offerings across communities', async () => {
  const scenarios = [
    {
      term: 'video editing',
      requester: 'Bengaluru Campus Builders',
      requesterRole: 'College student',
      provider: 'Video Editors and Content Creators',
      providerRole: 'Short-form video editor',
      category: 'creative',
    },
    {
      term: 'plumber',
      requester: 'Banyan Grove Apartments',
      requesterRole: 'Apartment resident',
      provider: 'Home Maintenance and Repair Services',
      providerRole: 'Local plumber',
      category: 'home-repair',
    },
    {
      term: 'chartered accountant',
      requester: 'Indiranagar Founders & Makers',
      requesterRole: 'Early-stage founder',
      provider: 'Chartered Accountants and Tax Professionals',
      providerRole: 'Small-business accountant',
      category: 'other',
    },
    {
      term: 'digital marketing',
      requester: 'Restaurants and Cafes',
      requesterRole: 'Restaurant manager',
      provider: 'Digital Marketing and Advertising',
      providerRole: 'Digital marketing planner',
      category: 'creative',
    },
    {
      term: 'website developer',
      requester: 'Grocery and FMCG Retailers',
      requesterRole: 'Grocery retailer',
      provider: 'Software Developers and IT Professionals',
      providerRole: 'Full-stack developer',
      category: 'tech-help',
    },
    {
      term: 'farm produce logistics',
      requester: 'Agriculture, Dairy and Agritech',
      requesterRole: 'Farmer',
      provider: 'Logistics and Delivery Services',
      providerRole: 'Last-mile logistics planner',
      category: 'other',
    },
    {
      term: 'property photography',
      requester: 'Real Estate Brokers and Builders Network',
      requesterRole: 'Property consultant',
      provider: 'Weekend Shutterbugs',
      providerRole: 'Property photographer',
      category: 'creative',
    },
    {
      term: 'food packaging',
      requester: 'Cloud Kitchens and Food Entrepreneurs',
      requesterRole: 'Food entrepreneur',
      provider: 'Retailers, Wholesalers and Distributors Network',
      providerRole: 'Retail wholesaler',
      category: 'buy-sell',
    },
  ]

  for (const scenario of scenarios) {
    const matches = await q(`
      select requester.id as requester_id, provider.id as provider_id
      from public.communities requester_community
      join public.memberships requester_membership
        on requester_membership.community_id = requester_community.id
      join public.profiles requester on requester.id = requester_membership.user_id
      join auth.users requester_user on requester_user.id = requester.id
      join public.offerings interest
        on interest.user_id = requester.id and interest.kind = 'interest' and interest.is_active
      join public.communities provider_community on provider_community.name = $2
      join public.memberships provider_membership
        on provider_membership.community_id = provider_community.id
      join public.profiles provider on provider.id = provider_membership.user_id
      join auth.users provider_user on provider_user.id = provider.id
      join public.offerings offering
        on offering.user_id = provider.id and offering.kind in ('skill', 'service', 'product') and offering.is_active
      where requester_community.name = $1
        and requester_community.is_sample and provider_community.is_sample
        and requester.headline ilike '%' || $3 || '%'
        and provider.headline ilike '%' || $4 || '%'
        and lower(interest.label) like '%' || lower($5) || '%'
        and offering.search_vector @@ plainto_tsquery('english', $5)
        and offering.category_slug = $6
        and offering.visibility = 'external'
        and requester.discoverable and requester_membership.discoverable_externally
        and provider.discoverable and provider_membership.discoverable_externally
        and requester_community.discovery_policy = 'opted_in'
        and provider_community.discovery_policy = 'opted_in'
        and requester_user.raw_app_meta_data ->> 'sample' = 'true'
        and provider_user.raw_app_meta_data ->> 'sample' = 'true'
        and requester.id <> provider.id
        and not exists (
          select 1 from public.memberships other_membership
          where other_membership.community_id = provider_community.id
            and other_membership.user_id = requester.id
        )
        and not exists (
          select 1 from public.memberships other_membership
          where other_membership.community_id = requester_community.id
            and other_membership.user_id = provider.id
        )
    `, [
      scenario.requester,
      scenario.provider,
      scenario.requesterRole,
      scenario.providerRole,
      scenario.term,
      scenario.category,
    ])
    assert.ok(matches.length > 0, `query "${scenario.term}" should match a provider across the two sample communities`)
    assert.ok(matches.every((match) => match.requester_id !== match.provider_id))
  }

  await assert.rejects(
    as(guest, () => q(`select user_id from public.search_people_external(array['plumber'])`)),
    /permission denied/,
    'external profiles are unavailable to clients until the approval flow exists',
  )
})
