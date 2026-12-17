// Phase 6A: Community Business Promotions — schema, RLS, matching, frequency
// caps, admin isolation, click tracking, and aggregate-only analytics.
//
// Run with: npm run test:db

import { test, before } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const db = new PGlite({ extensions: { pg_trgm } });

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const U = {
  owner: id(1),
  adminA: id(2),
  adminB: id(3),
  memberA: id(4),
  memberB: id(5),
  outsider: id(6),
  guest: id(7),
  adminSample: id(8),
};
const C = { a: id(101), b: id(102), sample: id(103), sampleB: id(104) };
const B = { biz: id(201), sampleBiz: id(202) };
const P = { active: id(301), expired: id(302), geoMismatch: id(303), samplePromo: id(304), searchPromo: id(306) };
const A = {
  activeA: id(401),
  activeB: id(402),
  expiredA: id(403),
  geoA: id(404),
  sampleA: id(405),
  sampleB: id(406),
  searchSample: id(408),
};

async function as(userId, fn) {
  const claims = userId ? JSON.stringify({ sub: userId, role: "authenticated" }) : "";
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [claims]);
  await db.exec(`set role ${userId ? "authenticated" : "anon"}`);
  try {
    return await fn();
  } finally {
    await db.exec("reset role");
    await db.query(`select set_config('request.jwt.claims', '', false)`);
  }
}
const q = async (sql, params = []) => (await db.query(sql, params)).rows;

before(async () => {
  await db.exec(await readFile(path.join(root, "tests/db/supabase-shim.sql"), "utf8"));
  const dir = path.join(root, "supabase/migrations");
  for (const file of (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(await readFile(path.join(dir, file), "utf8"));
  }
  for (const [key, uid] of Object.entries(U)) {
    const guest = key === "guest";
    await db.query(`insert into auth.users (id, email, raw_user_meta_data, is_anonymous) values ($1, $2, $3, $4)`, [
      uid,
      guest ? null : `${key}@example.test`,
      { full_name: `${key} User` },
      guest,
    ]);
  }
  await db.exec(`
    update public.profiles set locality = 'Jayanagar' where id = '${U.memberA}';
    update public.profiles set locality = 'Indiranagar' where id = '${U.memberB}';

    insert into public.communities (id, slug, name, locality, invite_code, is_sample) values
      ('${C.a}', 'comm-a', 'Community A', 'Jayanagar', 'COMMA001', false),
      ('${C.b}', 'comm-b', 'Community B', 'Whitefield', 'COMMB001', false),
      ('${C.sample}', 'comm-s', 'Sample Comm', 'Jayanagar', 'COMMS001', true),
      ('${C.sampleB}', 'comm-s-b', 'Sample Comm B', 'Indiranagar', 'COMMS002', true);

    insert into public.memberships (community_id, user_id, role) values
      ('${C.a}', '${U.adminA}', 'admin'),
      ('${C.b}', '${U.adminB}', 'admin'),
      ('${C.a}', '${U.memberA}', 'member'),
      ('${C.b}', '${U.memberB}', 'member'),
      ('${C.sample}', '${U.guest}', 'member'),
      ('${C.sampleB}', '${U.guest}', 'member'),
      ('${C.sample}', '${U.adminSample}', 'admin'),
      ('${C.sampleB}', '${U.adminSample}', 'admin');

    insert into public.community_promotion_configs (community_id, default_audience_segments) values
      ('${C.a}', array['residents']),
      ('${C.b}', array['professionals']),
      ('${C.sample}', array['residents']),
      ('${C.sampleB}', array['residents']);

    insert into public.offerings (user_id, kind, label) values
      ('${U.memberA}', 'interest', 'Maths');

    insert into public.business_profiles
      (id, owner_id, name, description, primary_category, products_services, location, is_active, is_sample)
    values
      ('${B.biz}', '${U.owner}', 'Jayanagar Tutors', 'Small-group CBSE maths classes.', 'education', 'Maths classes', 'Jayanagar', true, false),
      ('${B.sampleBiz}', '${U.owner}', 'Sample Biz', 'Sample business description.', 'education', 'Sample classes', 'Jayanagar', true, true);

    insert into public.promotion_campaigns
      (id, business_id, internal_name, headline, description, promoted_item, primary_category,
       audience_segments, interest_tags, geo_targeting, requires_geo_match,
       start_date, end_date, destination_type, destination_url, status, is_sample)
    values
      ('${P.active}', '${B.biz}', 'Maths Active', 'Evening Maths Batch', 'CBSE Class 10 coaching.', 'Maths batch', 'education',
       array['residents'], array['maths'], array['Jayanagar'], true,
       current_date - 2, current_date + 10, 'website', 'https://example.com/maths', 'submitted', false),

      ('${P.expired}', '${B.biz}', 'Maths Expired', 'Old Maths Batch', 'Already ended campaign.', 'Old batch', 'education',
       array['residents'], array['maths'], array[]::text[], false,
       current_date - 20, current_date - 2, 'website', 'https://example.com/old', 'active', false),

      ('${P.geoMismatch}', '${B.biz}', 'Koramangala Only', 'Koramangala Batch', 'Only for Koramangala.', 'Batch', 'education',
       array['residents'], array['maths'], array['Koramangala'], true,
       current_date - 2, current_date + 10, 'website', 'https://example.com/kora', 'active', false),

      ('${P.samplePromo}', '${B.sampleBiz}', 'Sample Promo', 'Sample Headline', 'Sample description here.', 'Sample item', 'education',
       array['residents'], array['gardening'], array[]::text[], false,
       current_date - 2, current_date + 10, 'website', 'https://example.com/sample', 'active', true);

    insert into public.promotion_campaigns
      (id, business_id, internal_name, headline, description, promoted_item, primary_category,
       audience_segments, interest_tags, geo_targeting, requires_geo_match,
       start_date, end_date, destination_type, destination_url, status, is_sample)
    values
      ('${P.searchPromo}', '${B.sampleBiz}', 'Search Promo', 'Gardening starter kit', 'Sample gardening promotion.', 'Gardening kit', 'education',
       array['residents'], array['gardening'], array[]::text[], false,
       current_date - 2, current_date + 10, 'website', 'https://example.com/sample', 'active', true);

    insert into public.campaign_community_approvals (id, campaign_id, community_id, status) values
      ('${A.activeA}', '${P.active}', '${C.a}', 'pending'),
      ('${A.activeB}', '${P.active}', '${C.b}', 'pending'),
      ('${A.expiredA}', '${P.expired}', '${C.a}', 'approved'),
      ('${A.geoA}', '${P.geoMismatch}', '${C.a}', 'approved'),
      ('${A.sampleA}', '${P.samplePromo}', '${C.sample}', 'pending'),
      ('${A.sampleB}', '${P.samplePromo}', '${C.sampleB}', 'pending'),
      ('${A.searchSample}', '${P.searchPromo}', '${C.sample}', 'pending');

    insert into public.promotion_impressions (campaign_id, community_id, viewer_id, impression_date, is_demo)
    values ('${P.samplePromo}', '${C.sample}', '${U.guest}', current_date - 1, true);
    insert into public.promotion_clicks (campaign_id, community_id, viewer_id, is_demo)
    values ('${P.samplePromo}', '${C.sample}', '${U.guest}', true);
  `);
});

test("prohibited categories are rejected at database level", async () => {
  await assert.rejects(
    as(U.owner, () =>
      q(
        `insert into public.promotion_campaigns
         (business_id, internal_name, headline, description, promoted_item, primary_category, start_date, end_date, destination_type, destination_url, is_sample)
         values ($1, 'Bad', 'Bad Headline', 'Bad description text', 'Item', 'restricted-prohibited', current_date, current_date + 5, 'website', 'https://example.com', true)`,
        [B.sampleBiz],
      ),
    ),
    /prohibited_category/,
  );
});

test("unauthorized member cannot review or approve promotions", async () => {
  await assert.rejects(
    as(U.memberA, () => q(`select public.review_campaign_approval($1, 'approve', null)`, [A.activeA])),
    /not_found/,
  );
  await assert.rejects(
    as(U.adminB, () => q(`select public.review_campaign_approval($1, 'approve', null)`, [A.activeA])),
    /not_found/,
  );
});

test("business users can create sample campaigns and submit them only to sample communities", async () => {
  const businessId = id(205);
  const campaignId = id(305);
  const approvalId = id(407);

  await as(U.owner, () =>
    q(
      `insert into public.business_profiles
       (id, owner_id, name, description, primary_category, products_services, location, is_sample)
       values ($1, $2, 'Prototype Tutor', 'A fictional sample business.', 'education', 'Maths classes', 'Jayanagar', true)`,
      [businessId, U.owner],
    ),
  );
  await assert.rejects(
    as(U.owner, () =>
      q(
        `insert into public.business_profiles
         (owner_id, name, description, primary_category, products_services, location, is_sample)
         values ($1, 'Live Tutor', 'A real business profile.', 'education', 'Maths classes', 'Jayanagar', false)`,
        [U.owner],
      ),
    ),
    /row-level security/,
  );

  await as(U.owner, () =>
    q(
      `insert into public.promotion_campaigns
       (id, business_id, internal_name, headline, description, promoted_item, primary_category,
        start_date, end_date, destination_type, destination_url, is_sample)
       values ($1, $2, 'Prototype campaign', 'Sample headline', 'Sample campaign description.',
        'Maths classes', 'education', current_date, current_date + 5, 'website', 'https://example.com/sample', true)`,
      [campaignId, businessId],
    ),
  );

  await as(U.owner, () =>
    q(
      `insert into public.campaign_community_approvals (id, campaign_id, community_id, status)
       values ($1, $2, $3, 'pending')`,
      [approvalId, campaignId, C.sample],
    ),
  );
  await assert.rejects(
    as(U.owner, () =>
      q(
        `insert into public.campaign_community_approvals (campaign_id, community_id, status)
         values ($1, $2, 'pending')`,
        [campaignId, C.a],
      ),
    ),
    /row-level security/,
  );

  const visibleSamples = await as(U.owner, () => q(`select id from public.communities where is_sample`));
  assert.ok(visibleSamples.some((row) => row.id === C.sample));
  assert.ok(!visibleSamples.some((row) => row.id === C.a));
});

test("only sample-community admins can review; approval remains independent per sample community", async () => {
  await assert.rejects(
    as(U.adminA, () => q(`select public.review_campaign_approval($1, 'approve', null)`, [A.activeA])),
    /not_found/,
  );
  await assert.rejects(
    as(U.adminSample, () => q(`select public.review_campaign_approval($1, 'reject', null)`, [A.sampleB])),
    /reason_required/,
  );

  const resA = await as(U.adminSample, () =>
    q(`select public.review_campaign_approval($1, 'approve', null) as s`, [A.sampleA]),
  );
  assert.equal(resA[0].s, "approved");

  const [{ status }] = await q(`select status from public.campaign_community_approvals where id = $1`, [A.sampleB]);
  assert.equal(status, "pending");

  const resB = await as(U.adminSample, () =>
    q(`select public.review_campaign_approval($1, 'reject', 'Not relevant to this sample group') as s`, [A.sampleB]),
  );
  assert.equal(resB[0].s, "rejected");
});

test("matching keeps campaigns out of real communities and sample campaigns in the guest demo", async () => {
  const [sampleRpcPrivileges] = await q(`
    select
      has_function_privilege('authenticated', 'public.eligible_sample_home_promotions(uuid, date)', 'execute') as authenticated,
      has_function_privilege('anon', 'public.eligible_sample_home_promotions(uuid, date)', 'execute') as anonymous,
      has_function_privilege('authenticated', 'public.eligible_home_promotions(uuid, date)', 'execute') as legacy
  `);
  assert.equal(sampleRpcPrivileges.authenticated, true);
  assert.equal(sampleRpcPrivileges.anonymous, false);
  assert.equal(sampleRpcPrivileges.legacy, false);

  const rows1 = await as(U.memberA, () =>
    q(`select campaign_id from public.eligible_sample_home_promotions($1)`, [C.a]),
  );
  assert.equal(rows1.length, 0);

  const rowsB = await as(U.memberB, () =>
    q(`select campaign_id from public.eligible_sample_home_promotions($1)`, [C.b]),
  );
  assert.equal(rowsB.length, 0);

  const rowsOut = await as(U.outsider, () =>
    q(`select campaign_id from public.eligible_sample_home_promotions($1)`, [C.a]),
  );
  assert.equal(rowsOut.length, 0);

  const rowsGuest = await as(U.guest, () =>
    q(`select campaign_id, match_reason from public.eligible_sample_home_promotions($1)`, [C.sample]),
  );
  assert.deepEqual(
    rowsGuest.map((r) => r.campaign_id),
    [P.samplePromo],
  );
  assert.match(rowsGuest[0].match_reason, /Residents/i);

  // Impression deduplication & daily cap (max 1 per campaign per day)
  const imp1 = await as(U.guest, () =>
    q(`select public.record_promotion_impression($1, $2) as ok`, [P.samplePromo, C.sample]),
  );
  assert.equal(imp1[0].ok, true);
  const rowsAfterImp = await as(U.guest, () =>
    q(`select campaign_id from public.eligible_sample_home_promotions($1)`, [C.sample]),
  );
  assert.equal(rowsAfterImp.length, 0);

  // Click tracking records click and returns destination URL
  const clickUrl = await as(U.guest, () =>
    q(`select public.record_promotion_click($1, $2) as url`, [P.samplePromo, C.sample]),
  );
  assert.equal(clickUrl[0].url, "https://example.com/sample");

  await assert.rejects(
    as(U.memberA, () => q(`select public.eligible_home_promotions($1)`, [C.a])),
    /permission denied/,
  );
});

test("member preference opt-out and campaign dismissal block promotions", async () => {
  // Test tomorrow's date so daily cap doesn't mask preference/dismissal tests
  const tomorrow = new Date(Date.now() + 86400 * 1000).toISOString().slice(0, 10);

  // Opt-out disables promotions
  await as(U.guest, () =>
    q(`insert into public.member_promotion_preferences (user_id, promotions_enabled) values ($1, false)`, [U.guest]),
  );
  const optedOut = await as(U.guest, () =>
    q(`select campaign_id from public.eligible_sample_home_promotions($1, $2::date)`, [C.sample, tomorrow]),
  );
  assert.equal(optedOut.length, 0);

  // Re-enable, then dismiss the campaign
  await as(U.guest, () =>
    q(`update public.member_promotion_preferences set promotions_enabled = true where user_id = $1`, [U.guest]),
  );
  await as(U.guest, () =>
    q(`insert into public.member_campaign_dismissals (user_id, campaign_id, reason) values ($1, $2, 'hidden')`, [
      U.guest,
      P.samplePromo,
    ]),
  );
  const dismissed = await as(U.guest, () =>
    q(`select campaign_id from public.eligible_sample_home_promotions($1, $2::date)`, [C.sample, tomorrow]),
  );
  assert.equal(dismissed.length, 0);
});

test("business analytics returns aggregate counts only and never exposes member identity", async () => {
  const stats = await as(U.owner, () => q(`select * from public.business_campaign_analytics($1)`, [B.sampleBiz]));
  const rowA = stats.find((s) => s.campaign_id === P.samplePromo && s.community_id === C.sample);
  assert.ok(rowA);
  assert.equal(Number(rowA.impressions), 2);
  assert.equal(Number(rowA.clicks), 2);
  assert.equal(rowA.is_demo, true);
  // Ensure no viewer_id/email/phone columns exist on analytics output
  assert.equal("viewer_id" in rowA, false);

  // Non-owners see nothing
  const otherStats = await as(U.memberA, () =>
    q(`select * from public.business_campaign_analytics($1)`, [B.sampleBiz]),
  );
  assert.equal(otherStats.length, 0);

  const realStats = await as(U.owner, () => q(`select * from public.business_campaign_analytics($1)`, [B.biz]));
  assert.equal(realStats.length, 0);

  // Direct reads on promotion_impressions / promotion_clicks are denied
  await assert.rejects(as(U.owner, () => q(`select * from public.promotion_impressions`)), /permission denied/);
  await assert.rejects(as(U.owner, () => q(`select * from public.promotion_clicks`)), /permission denied/);
});

test("admin pausing or revoking approval stops promotion immediately", async () => {
  const dayAfter = new Date(Date.now() + 2 * 86400 * 1000).toISOString().slice(0, 10);
  // Clear dismissal for check
  await as(U.guest, () => q(`delete from public.member_campaign_dismissals where user_id = $1`, [U.guest]));

  await as(U.adminSample, () => q(`select public.review_campaign_approval($1, 'pause', null)`, [A.sampleA]));
  const paused = await as(U.guest, () =>
    q(`select campaign_id from public.eligible_sample_home_promotions($1, $2::date)`, [C.sample, dayAfter]),
  );
  assert.equal(paused.length, 0);

  await as(U.adminSample, () => q(`select public.review_campaign_approval($1, 'approve', null)`, [A.sampleA]));
  await as(U.adminSample, () =>
    q(`select public.review_campaign_approval($1, 'revoke', 'Expired prototype')`, [A.sampleA]),
  );
  const revoked = await as(U.guest, () =>
    q(`select campaign_id from public.eligible_sample_home_promotions($1, $2::date)`, [C.sample, dayAfter]),
  );
  assert.equal(revoked.length, 0);
});

test("material campaign edits reset approvals and search sponsorship requires direct relevance", async () => {
  await q(`update public.campaign_community_approvals
           set status = 'approved', reviewed_by = $1, reviewed_at = now()
           where id = $2`, [U.adminSample, A.searchSample]);
  await q(`update public.promotion_campaigns set headline = 'Revised gardening kit' where id = $1`, [P.searchPromo]);
  const [reset] = await q(`select status, decision_reason, reviewed_by, reviewed_at
                           from public.campaign_community_approvals where id = $1`, [A.searchSample]);
  assert.deepEqual(reset, { status: "pending", decision_reason: null, reviewed_by: null, reviewed_at: null });

  await q(`update public.campaign_community_approvals set status = 'approved' where id = $1`, [A.searchSample]);
  const unrelated = await as(U.guest, () =>
    q(`select campaign_id from public.eligible_sample_search_promotions($1, $2)`, [C.sample, ["maths"]]),
  );
  assert.deepEqual(unrelated, [], "matching audience segments alone cannot sponsor an unrelated search");

  const relevant = await as(U.guest, () =>
    q(`select campaign_id, match_reason from public.eligible_sample_search_promotions($1, $2)`, [C.sample, ["gardening"]]),
  );
  assert.deepEqual(relevant.map((row) => row.campaign_id), [P.searchPromo]);
  assert.match(relevant[0].match_reason, /gardening/i);

  await q(`update public.community_promotion_configs
           set default_audience_segments = array[]::text[] where community_id = $1`, [C.sample]);
  await as(U.guest, () =>
    q(`insert into public.offerings (user_id, kind, label) values ($1, 'service', 'Gardening')`, [U.guest]),
  );
  const providerOfferingIsNotAnInterest = await as(U.guest, () =>
    q(`select campaign_id from public.eligible_sample_home_promotions($1, current_date + 1)`, [C.sample]),
  );
  assert.deepEqual(providerOfferingIsNotAnInterest, [], "providing a service does not become an ad interest");
  await as(U.guest, () => q(`delete from public.offerings where user_id = $1`, [U.guest]));
  await q(`update public.community_promotion_configs
           set default_audience_segments = array['residents']::text[] where community_id = $1`, [C.sample]);

  await as(U.guest, () =>
    q(
      `insert into public.member_promotion_preferences (user_id, promotions_enabled)
       values ($1, false) on conflict (user_id) do update set promotions_enabled = false`,
      [U.guest],
    ),
  );
  const optedOut = await as(U.guest, () =>
    q(`select campaign_id from public.eligible_sample_search_promotions($1, $2)`, [C.sample, ["gardening"]]),
  );
  assert.deepEqual(optedOut, [], "member promotion opt-out blocks sponsored search");
  await as(U.guest, () =>
    q(`update public.member_promotion_preferences set promotions_enabled = true where user_id = $1`, [U.guest]),
  );

  const realCommunity = await as(U.memberA, () =>
    q(`select campaign_id from public.eligible_sample_search_promotions($1, $2)`, [C.a, ["maths"]]),
  );
  assert.deepEqual(realCommunity, [], "sample promotions are never eligible in real communities");

  await q(`update public.community_promotion_configs
           set max_campaign_impressions_per_day = 3 where community_id = $1`, [C.sample]);
  const firstImpression = await as(U.guest, () =>
    q(`select public.record_sample_search_promotion_impression($1, $2, $3) as ok`, [
      P.searchPromo, C.sample, ["gardening"],
    ]),
  );
  assert.equal(firstImpression[0].ok, true);
  const afterDailyCap = await as(U.guest, () =>
    q(`select campaign_id from public.eligible_sample_search_promotions($1, $2)`, [C.sample, ["gardening"]]),
  );
  assert.deepEqual(afterDailyCap, [], "the SQL daily frequency cap applies after the search impression");
  const rejectedSecondImpression = await as(U.guest, () =>
    q(`select public.record_sample_search_promotion_impression($1, $2, $3) as ok`, [
      P.searchPromo, C.sample, ["gardening"],
    ]),
  );
  assert.equal(rejectedSecondImpression[0].ok, false);
  const impressions = await as(U.guest, () =>
    q(`select public.my_promotion_impressions_today() as count`),
  );
  assert.equal(impressions[0].count, 2);
});
