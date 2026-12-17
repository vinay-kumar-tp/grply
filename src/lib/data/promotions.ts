import "server-only";
import { createClient } from "@/lib/supabase/server";
import {
  DEFAULT_AUDIENCE_SEGMENTS,
  DEFAULT_BUSINESS_CATEGORIES,
  type ApprovalStatus,
  type BusinessCategoryInfo,
  type CampaignStatus,
  type DestinationType,
  type ReviewLevel,
} from "@/lib/promotions/validation";
import { DEFAULT_FREQUENCY_POLICY, type FrequencyPolicy } from "@/lib/promotions/matching";
import { queryToGroups } from "@/lib/search/query";
import type { Viewer } from "./viewer";

export type AudienceSegmentInfo = { slug: string; label: string; description: string | null };

export type BusinessProfile = {
  id: string;
  ownerId: string;
  name: string;
  logoUrl: string | null;
  description: string;
  primaryCategory: string;
  subcategory: string | null;
  productsServices: string;
  location: string;
  serviceAreas: string[];
  websiteUrl: string | null;
  enquiryMethod: "whatsapp" | "phone" | "email" | null;
  enquiryValue: string | null;
  isActive: boolean;
  isSample: boolean;
  createdAt: string;
  updatedAt: string;
};

export type CampaignApproval = {
  id: string;
  communityId: string;
  communityName: string;
  communityIsSample: boolean;
  status: ApprovalStatus;
  relevanceReason: string | null;
  decisionReason: string | null;
  reviewedAt: string | null;
};

export type PromotionCampaign = {
  id: string;
  businessId: string;
  internalName: string;
  headline: string;
  description: string;
  creativeUrl: string | null;
  promotedItem: string;
  primaryCategory: string;
  subcategory: string | null;
  audienceSegments: string[];
  interestTags: string[];
  geoTargeting: string[];
  requiresGeoMatch: boolean;
  serviceArea: string | null;
  offerText: string | null;
  startDate: string;
  endDate: string;
  destinationType: DestinationType;
  destinationUrl: string;
  status: CampaignStatus;
  isSample: boolean;
  createdAt: string;
  approvals: CampaignApproval[];
};

export type HomePromotion = {
  campaignId: string;
  businessId: string;
  businessName: string;
  businessLogoUrl: string | null;
  headline: string;
  description: string;
  creativeUrl: string | null;
  promotedItem: string;
  categorySlug: string;
  categoryLabel: string;
  offerText: string | null;
  serviceArea: string | null;
  destinationType: DestinationType;
  destinationUrl: string;
  matchReason: string;
  isSample: boolean;
};

export type AdminReviewItem = {
  approvalId: string;
  approvalStatus: ApprovalStatus;
  relevanceReason: string | null;
  decisionReason: string | null;
  reviewedAt: string | null;
  campaignId: string;
  campaignStatus: CampaignStatus;
  internalName: string;
  headline: string;
  description: string;
  creativeUrl: string | null;
  promotedItem: string;
  primaryCategory: string;
  categoryLabel: string;
  categoryReviewLevel: ReviewLevel;
  categoryPolicyNote: string | null;
  subcategory: string | null;
  audienceSegments: string[];
  interestTags: string[];
  geoTargeting: string[];
  requiresGeoMatch: boolean;
  serviceArea: string | null;
  offerText: string | null;
  startDate: string;
  endDate: string;
  destinationType: DestinationType;
  destinationUrl: string;
  business: {
    id: string;
    name: string;
    logoUrl: string | null;
    description: string;
    location: string;
    serviceAreas: string[];
    productsServices: string;
    websiteUrl: string | null;
    isSample: boolean;
  };
};

export type CampaignAnalyticsRow = {
  campaignId: string;
  internalName: string;
  headline: string;
  campaignStatus: CampaignStatus;
  startDate: string;
  endDate: string;
  communityId: string | null;
  communityName: string | null;
  approvalStatus: ApprovalStatus | null;
  isDemo: boolean;
  impressions: number;
  clicks: number;
};

export async function getPromotionTaxonomy(): Promise<{
  categories: BusinessCategoryInfo[];
  segments: AudienceSegmentInfo[];
}> {
  const supabase = await createClient();
  const [{ data: cats }, { data: segs }] = await Promise.all([
    supabase
      .from("business_categories")
      .select("slug, label, review_level, policy_note, sort_order, is_active")
      .eq("is_active", true)
      .order("sort_order"),
    supabase
      .from("audience_segments")
      .select("slug, label, description, sort_order, is_active")
      .eq("is_active", true)
      .order("sort_order"),
  ]);

  return {
    categories:
      cats && cats.length > 0
        ? cats.map((c) => ({
            slug: c.slug,
            label: c.label,
            reviewLevel: c.review_level as ReviewLevel,
            policyNote: c.policy_note,
          }))
        : DEFAULT_BUSINESS_CATEGORIES,
    segments:
      segs && segs.length > 0
        ? segs.map((s) => ({ slug: s.slug, label: s.label, description: s.description }))
        : DEFAULT_AUDIENCE_SEGMENTS.map((s) => ({ ...s, description: null })),
  };
}

export async function getMemberPromotionPreference(userId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("member_promotion_preferences")
    .select("promotions_enabled")
    .eq("user_id", userId)
    .maybeSingle();
  return data?.promotions_enabled ?? true;
}

export async function getCommunityPromotionConfig(communityId: string): Promise<{
  defaultAudienceSegments: string[];
  policy: FrequencyPolicy;
}> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("community_promotion_configs")
    .select("default_audience_segments, max_impressions_per_day, max_campaign_impressions_per_day, min_organic_gap")
    .eq("community_id", communityId)
    .maybeSingle();

  if (!data) {
    return {
      defaultAudienceSegments: ["residents"],
      policy: DEFAULT_FREQUENCY_POLICY,
    };
  }
  return {
    defaultAudienceSegments: data.default_audience_segments ?? ["residents"],
    policy: {
      maxImpressionsPerDay: data.max_impressions_per_day,
      maxCampaignImpressionsPerDay: data.max_campaign_impressions_per_day,
      minOrganicGap: data.min_organic_gap,
      maxPerVisit: 1,
    },
  };
}

export async function getEligibleHomePromotions(communityId: string): Promise<{
  promotions: HomePromotion[];
  impressionsToday: number;
  policy: FrequencyPolicy;
}> {
  const supabase = await createClient();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

  const [config, promotionsResult, impressionsResult] = await Promise.all([
    getCommunityPromotionConfig(communityId),
    supabase.rpc("eligible_sample_home_promotions", { p_community: communityId }),
    supabase
      .rpc("my_promotion_impressions_today", { p_today: today }),
  ]);
  if (promotionsResult.error) throw new Error(`Home promotions failed: ${promotionsResult.error.message}`);
  if (impressionsResult.error) throw new Error(`Promotion frequency lookup failed: ${impressionsResult.error.message}`);

  return {
    promotions: (promotionsResult.data ?? []).map((p) => ({
      campaignId: p.campaign_id,
      businessId: p.business_id,
      businessName: p.business_name,
      businessLogoUrl: p.business_logo_url,
      headline: p.headline,
      description: p.description,
      creativeUrl: p.creative_url,
      promotedItem: p.promoted_item,
      categorySlug: p.category_slug,
      categoryLabel: p.category_label,
      offerText: p.offer_text,
      serviceArea: p.service_area,
      destinationType: p.destination_type as DestinationType,
      destinationUrl: p.destination_url,
      matchReason: p.match_reason,
      isSample: p.is_sample,
    })),
    impressionsToday: impressionsResult.data,
    policy: config.policy,
  };
}

export async function getEligibleSearchPromotion(query: string, communityId: string): Promise<HomePromotion | null> {
  const groups = queryToGroups(query).groups;
  if (groups.length === 0) return null;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("eligible_sample_search_promotions", {
    p_community: communityId,
    p_groups: groups,
  });
  if (error) throw new Error(`Search promotions failed: ${error.message}`);

  const promotion = data?.[0];
  if (!promotion) return null;

  const { data: recorded, error: recordError } = await supabase.rpc("record_sample_search_promotion_impression", {
    p_campaign: promotion.campaign_id,
    p_community: communityId,
    p_groups: groups,
  });
  if (recordError) throw new Error(`Search promotion impression failed: ${recordError.message}`);
  if (!recorded) return null;

  return {
    campaignId: promotion.campaign_id,
    businessId: promotion.business_id,
    businessName: promotion.business_name,
    businessLogoUrl: promotion.business_logo_url,
    headline: promotion.headline,
    description: promotion.description,
    creativeUrl: promotion.creative_url,
    promotedItem: promotion.promoted_item,
    categorySlug: promotion.category_slug,
    categoryLabel: promotion.category_label,
    offerText: promotion.offer_text,
    serviceArea: promotion.service_area,
    destinationType: promotion.destination_type as DestinationType,
    destinationUrl: promotion.destination_url,
    matchReason: promotion.match_reason,
    isSample: promotion.is_sample,
  };
}

export async function recordHomePromotionImpression(campaignId: string, communityId: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("record_promotion_impression", {
    p_campaign: campaignId,
    p_community: communityId,
  });
  if (error) throw new Error(`Home promotion impression failed: ${error.message}`);
}

export async function getOwnedBusinesses(viewer: Viewer): Promise<BusinessProfile[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("business_profiles")
    .select("*")
    .eq("owner_id", viewer.id)
    .eq("is_sample", true)
    .order("created_at", { ascending: false });

  return (data ?? []).map((b) => ({
    id: b.id,
    ownerId: b.owner_id,
    name: b.name,
    logoUrl: b.logo_url,
    description: b.description,
    primaryCategory: b.primary_category,
    subcategory: b.subcategory,
    productsServices: b.products_services,
    location: b.location,
    serviceAreas: b.service_areas ?? [],
    websiteUrl: b.website_url,
    enquiryMethod: b.enquiry_method,
    enquiryValue: b.enquiry_value,
    isActive: b.is_active,
    isSample: b.is_sample,
    createdAt: b.created_at,
    updatedAt: b.updated_at,
  }));
}

export async function getBusinessCampaigns(businessId: string): Promise<PromotionCampaign[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("promotion_campaigns")
    .select(
      `*,
       approvals:campaign_community_approvals(
         id, community_id, status, relevance_reason, decision_reason, reviewed_at,
         community:communities(name, is_sample)
       )`,
    )
    .eq("business_id", businessId)
    .eq("is_sample", true)
    .order("created_at", { ascending: false });

  return (data ?? []).map((c) => ({
    id: c.id,
    businessId: c.business_id,
    internalName: c.internal_name,
    headline: c.headline,
    description: c.description,
    creativeUrl: c.creative_url,
    promotedItem: c.promoted_item,
    primaryCategory: c.primary_category,
    subcategory: c.subcategory,
    audienceSegments: c.audience_segments ?? [],
    interestTags: c.interest_tags ?? [],
    geoTargeting: c.geo_targeting ?? [],
    requiresGeoMatch: c.requires_geo_match,
    serviceArea: c.service_area,
    offerText: c.offer_text,
    startDate: c.start_date,
    endDate: c.end_date,
    destinationType: c.destination_type as DestinationType,
    destinationUrl: c.destination_url,
    status: c.status as CampaignStatus,
    isSample: c.is_sample,
    createdAt: c.created_at,
    approvals: (c.approvals ?? []).map((a) => ({
      id: a.id,
      communityId: a.community_id,
      communityName: a.community?.name ?? "Community",
      communityIsSample: a.community?.is_sample ?? false,
      status: a.status as ApprovalStatus,
      relevanceReason: a.relevance_reason,
      decisionReason: a.decision_reason,
      reviewedAt: a.reviewed_at,
    })),
  }));
}

export async function getSamplePromotionCommunities(): Promise<
  { id: string; name: string; locality: string | null; isSample: true }[]
> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("communities")
    .select("id, name, locality")
    .eq("is_sample", true)
    .order("name");

  return (data ?? []).map((community) => ({ ...community, isSample: true }));
}

export async function getBusinessAnalytics(businessId: string): Promise<CampaignAnalyticsRow[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("business_campaign_analytics", { p_business: businessId });
  return (data ?? []).map((r) => ({
    campaignId: r.campaign_id,
    internalName: r.internal_name,
    headline: r.headline,
    campaignStatus: r.campaign_status as CampaignStatus,
    startDate: r.start_date,
    endDate: r.end_date,
    communityId: r.community_id,
    communityName: r.community_name,
    approvalStatus: r.approval_status as ApprovalStatus | null,
    isDemo: r.is_demo,
    impressions: Number(r.impressions ?? 0),
    clicks: Number(r.clicks ?? 0),
  }));
}

export async function getCommunityPromotionReviews(communityId: string): Promise<AdminReviewItem[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("community_promotion_reviews", { p_community: communityId });
  return (data ?? []).map((r) => ({
    approvalId: r.approval_id,
    approvalStatus: r.approval_status as ApprovalStatus,
    relevanceReason: r.relevance_reason,
    decisionReason: r.decision_reason,
    reviewedAt: r.reviewed_at,
    campaignId: r.campaign_id,
    campaignStatus: r.campaign_status as CampaignStatus,
    internalName: r.internal_name,
    headline: r.headline,
    description: r.description,
    creativeUrl: r.creative_url,
    promotedItem: r.promoted_item,
    primaryCategory: r.primary_category,
    categoryLabel: r.category_label,
    categoryReviewLevel: r.category_review_level as ReviewLevel,
    categoryPolicyNote: r.category_policy_note,
    subcategory: r.subcategory,
    audienceSegments: r.audience_segments ?? [],
    interestTags: r.interest_tags ?? [],
    geoTargeting: r.geo_targeting ?? [],
    requiresGeoMatch: r.requires_geo_match,
    serviceArea: r.service_area,
    offerText: r.offer_text,
    startDate: r.start_date,
    endDate: r.end_date,
    destinationType: r.destination_type as DestinationType,
    destinationUrl: r.destination_url,
    business: {
      id: r.business_id,
      name: r.business_name,
      logoUrl: r.business_logo_url,
      description: r.business_description,
      location: r.business_location,
      serviceAreas: r.business_service_areas ?? [],
      productsServices: r.business_products_services,
      websiteUrl: r.business_website_url,
      isSample: r.business_is_sample,
    },
  }));
}
