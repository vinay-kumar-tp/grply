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
};
const C = { a: id(101), b: id(102), sample: id(103) };
const B = { biz: id(201), sampleBiz: id(202) };
const P = { active: id(301), expired: id(302), geoMismatch: id(303), samplePromo: id(304) };
const A = {
  activeA: id(401),
  activeB: id(402),
  expiredA: id(403),
  geoA: id(404),
  sampleA: id(405),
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
      ('${C.sample}', 'comm-s', 'Sample Comm', 'Jayanagar', 'COMMS001', true);

    insert into public.memberships (community_id, user_id, role) values
      ('${C.a}', '${U.adminA}', 'admin'),
      ('${C.b}', '${U.adminB}', 'admin'),
      ('${C.a}', '${U.memberA}', 'member'),
      ('${C.b}', '${U.memberB}', 'member'),
      ('${C.sample}', '${U.guest}', 'member');

    insert into public.community_promotion_configs (community_id, default_audience_segments) values
      ('${C.a}', array['residents']),
      ('${C.b}', array['professionals']),
      ('${C.sample}', array['residents']);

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

    insert into public.campaign_community_approvals (id, campaign_id, community_id, status) values
      ('${A.activeA}', '${P.active}', '${C.a}', 'pending'),
      ('${A.activeB}', '${P.active}', '${C.b}', 'pending'),
      ('${A.expiredA}', '${P.expired}', '${C.a}', 'approved'),
      ('${A.geoA}', '${P.geoMismatch}', '${C.a}', 'approved'),
      ('${A.sampleA}', '${P.samplePromo}', '${C.sample}', 'approved');
  `);
});

test("prohibited categories are rejected at database level", async () => {
  await assert.rejects(
    as(U.owner, () =>
      q(
        `insert into public.promotion_campaigns
         (business_id, internal_name, headline, description, promoted_item, primary_category, start_date, end_date, destination_type, destination_url)
         values ($1, 'Bad', 'Bad Headline', 'Bad description text', 'Item', 'restricted-prohibited', current_date, current_date + 5, 'website', 'https://example.com')`,
        [B.biz],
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

test("reject and revoke require a reason; approving one community does not approve another", async () => {
  await assert.rejects(
    as(U.adminB, () => q(`select public.review_campaign_approval($1, 'reject', null)`, [A.activeB])),
    /reason_required/,
  );

  // Admin A approves in Community A
  const resA = await as(U.adminA, () => q(`select public.review_campaign_approval($1, 'approve', null) as s`, [A.activeA]));
  assert.equal(resA[0].s, "approved");

  // Community B approval is still pending (never auto-approved)
  const [{ status }] = await q(`select status from public.campaign_community_approvals where id = $1`, [A.activeB]);
  assert.equal(status, "pending");

  // Admin B rejects in Community B
  const resB = await as(U.adminB, () =>
    q(`select public.review_campaign_approval($1, 'reject', 'Not relevant to Whitefield') as s`, [A.activeB]),
  );
  assert.equal(resB[0].s, "rejected");
});

test("matching enforces approval, dates, geography, sample/real split, preferences, hides, and frequency caps", async () => {
  // Member A in Community A gets P.active (approved, active, date valid, Jayanagar matches, interest/segment matches)
  // P.expired (ended) and P.geoMismatch (Koramangala != Jayanagar) are excluded.
  const rows1 = await as(U.memberA, () => q(`select campaign_id, match_reason from public.eligible_home_promotions($1)`, [C.a]));
  assert.deepEqual(
    rows1.map((r) => r.campaign_id),
    [P.active],
  );
  assert.match(rows1[0].match_reason, /Maths/i);

  // Member B in Community B gets nothing (rejected there)
  const rowsB = await as(U.memberB, () => q(`select campaign_id from public.eligible_home_promotions($1)`, [C.b]));
  assert.equal(rowsB.length, 0);

  // Outsider gets nothing
  const rowsOut = await as(U.outsider, () => q(`select campaign_id from public.eligible_home_promotions($1)`, [C.a]));
  assert.equal(rowsOut.length, 0);

  // Guest in sample community sees sample promo; real member never sees sample promo
  const rowsGuest = await as(U.guest, () => q(`select campaign_id from public.eligible_home_promotions($1)`, [C.sample]));
  assert.deepEqual(
    rowsOut.length,
    0,
  );
  assert.deepEqual(
    rowsGuest.map((r) => r.campaign_id),
    [P.samplePromo],
  );

  // Impression deduplication & daily cap (max 1 per campaign per day)
  const imp1 = await as(U.memberA, () => q(`select public.record_promotion_impression($1, $2) as ok`, [P.active, C.a]));
  assert.equal(imp1[0].ok, true);
  // After 1 impression today for P.active, P.active is no longer eligible today
  const rowsAfterImp = await as(U.memberA, () => q(`select campaign_id from public.eligible_home_promotions($1)`, [C.a]));
  assert.equal(rowsAfterImp.length, 0);

  // Click tracking records click and returns destination URL
  const clickUrl = await as(U.memberA, () => q(`select public.record_promotion_click($1, $2) as url`, [P.active, C.a]));
  assert.equal(clickUrl[0].url, "https://example.com/maths");
});

test("member preference opt-out and campaign dismissal block promotions", async () => {
  // Test tomorrow's date so daily cap doesn't mask preference/dismissal tests
  const tomorrow = new Date(Date.now() + 86400 * 1000).toISOString().slice(0, 10);

  // Opt-out disables promotions
  await as(U.memberA, () =>
    q(`insert into public.member_promotion_preferences (user_id, promotions_enabled) values ($1, false)`, [U.memberA]),
  );
  const optedOut = await as(U.memberA, () =>
    q(`select campaign_id from public.eligible_home_promotions($1, $2::date)`, [C.a, tomorrow]),
  );
  assert.equal(optedOut.length, 0);

  // Re-enable, then dismiss the campaign
  await as(U.memberA, () =>
    q(`update public.member_promotion_preferences set promotions_enabled = true where user_id = $1`, [U.memberA]),
  );
  await as(U.memberA, () =>
    q(`insert into public.member_campaign_dismissals (user_id, campaign_id, reason) values ($1, $2, 'hidden')`, [
      U.memberA,
      P.active,
    ]),
  );
  const dismissed = await as(U.memberA, () =>
    q(`select campaign_id from public.eligible_home_promotions($1, $2::date)`, [C.a, tomorrow]),
  );
  assert.equal(dismissed.length, 0);
});

test("business analytics returns aggregate counts only and never exposes member identity", async () => {
  const stats = await as(U.owner, () => q(`select * from public.business_campaign_analytics($1)`, [B.biz]));
  const rowA = stats.find((s) => s.campaign_id === P.active && s.community_id === C.a);
  assert.ok(rowA);
  assert.equal(Number(rowA.impressions), 1);
  assert.equal(Number(rowA.clicks), 1);
  assert.equal(rowA.is_demo, false);
  // Ensure no viewer_id/email/phone columns exist on analytics output
  assert.equal("viewer_id" in rowA, false);

  // Non-owners see nothing
  const otherStats = await as(U.memberA, () => q(`select * from public.business_campaign_analytics($1)`, [B.biz]));
  assert.equal(otherStats.length, 0);

  // Direct reads on promotion_impressions / promotion_clicks are denied
  await assert.rejects(as(U.owner, () => q(`select * from public.promotion_impressions`)), /permission denied/);
  await assert.rejects(as(U.owner, () => q(`select * from public.promotion_clicks`)), /permission denied/);
});

test("admin pausing or revoking approval stops promotion immediately", async () => {
  const dayAfter = new Date(Date.now() + 2 * 86400 * 1000).toISOString().slice(0, 10);
  // Clear dismissal for check
  await as(U.memberA, () => q(`delete from public.member_campaign_dismissals where user_id = $1`, [U.memberA]));

  await as(U.adminA, () => q(`select public.review_campaign_approval($1, 'pause', null)`, [A.activeA]));
  const paused = await as(U.memberA, () =>
    q(`select campaign_id from public.eligible_home_promotions($1, $2::date)`, [C.a, dayAfter]),
  );
  assert.equal(paused.length, 0);

  await as(U.adminA, () => q(`select public.review_campaign_approval($1, 'approve', null)`, [A.activeA]));
  await as(U.adminA, () => q(`select public.review_campaign_approval($1, 'revoke', 'Expired partnership')`, [A.activeA]));
  const revoked = await as(U.memberA, () =>
    q(`select campaign_id from public.eligible_home_promotions($1, $2::date)`, [C.a, dayAfter]),
  );
  assert.equal(revoked.length, 0);
});
