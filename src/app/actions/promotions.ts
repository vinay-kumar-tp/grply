"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/data/viewer";
import {
  parseCsvTags,
  validateBusinessInput,
  validateCampaignInput,
  type BusinessErrors,
  type BusinessInput,
  type CampaignErrors,
  type CampaignInput,
  type DestinationType,
} from "@/lib/promotions/validation";
import { createClient } from "@/lib/supabase/server";

export type BusinessFormState =
  | { status: "idle" }
  | { status: "saved"; businessId: string; at: number }
  | { status: "error"; message?: string; fieldErrors?: BusinessErrors };

export type CampaignFormState =
  | { status: "idle" }
  | { status: "saved"; campaignId: string; at: number }
  | { status: "error"; message?: string; fieldErrors?: CampaignErrors };

export type PromoActionState =
  | { status: "idle" }
  | { status: "done"; at: number }
  | { status: "error"; message: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const clean = (v: FormDataEntryValue | null, max = 500) =>
  typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "";

async function loadCategorySets() {
  const supabase = await createClient();
  const { data } = await supabase.from("business_categories").select("slug, review_level, is_active");
  const allowed = new Set<string>();
  const prohibited = new Set<string>();
  for (const row of data ?? []) {
    if (row.is_active) allowed.add(row.slug);
    if (row.review_level === "prohibited") prohibited.add(row.slug);
  }
  return { allowed, prohibited };
}

export async function saveBusinessProfile(_prev: BusinessFormState, formData: FormData): Promise<BusinessFormState> {
  const viewer = await getViewer();
  if (!viewer) return { status: "error", message: "Your session has ended. Please sign in again." };
  if (viewer.isGuest) return { status: "error", message: "Sign in with a real account to create a business profile." };

  const businessId = String(formData.get("businessId") ?? "");
  const enquiryMethodRaw = String(formData.get("enquiryMethod") ?? "");
  const enquiryMethod =
    enquiryMethodRaw === "whatsapp" || enquiryMethodRaw === "phone" || enquiryMethodRaw === "email"
      ? enquiryMethodRaw
      : "";

  const input: BusinessInput = {
    name: clean(formData.get("name"), 80),
    logoUrl: clean(formData.get("logoUrl"), 500),
    description: clean(formData.get("description"), 600),
    primaryCategory: String(formData.get("primaryCategory") ?? ""),
    subcategory: clean(formData.get("subcategory"), 60),
    productsServices: clean(formData.get("productsServices"), 300),
    location: clean(formData.get("location"), 100),
    serviceAreas: parseCsvTags(String(formData.get("serviceAreas") ?? ""), 10),
    websiteUrl: clean(formData.get("websiteUrl"), 500),
    enquiryMethod,
    enquiryValue: clean(formData.get("enquiryValue"), 120),
  };

  const { allowed, prohibited } = await loadCategorySets();
  const fieldErrors = validateBusinessInput(input, allowed, prohibited);
  if (Object.keys(fieldErrors).length > 0) return { status: "error", fieldErrors };

  const isActive = formData.get("isActive") !== "false";
  const supabase = await createClient();
  const payload = {
    name: input.name,
    logo_url: input.logoUrl || null,
    description: input.description,
    primary_category: input.primaryCategory,
    subcategory: input.subcategory || null,
    products_services: input.productsServices,
    location: input.location,
    service_areas: input.serviceAreas,
    website_url: input.websiteUrl || null,
    enquiry_method: input.enquiryMethod || null,
    enquiry_value: input.enquiryValue || null,
    is_active: isActive,
  };

  if (UUID.test(businessId)) {
    const { data, error } = await supabase
      .from("business_profiles")
      .update(payload)
      .eq("id", businessId)
      .eq("owner_id", viewer.id)
      .eq("is_sample", true)
      .select("id");
    if (error || !data?.[0]) {
      return { status: "error", message: "We couldn't update your business profile. Please try again." };
    }
    refresh();
    return { status: "saved", businessId: data[0].id, at: Date.now() };
  }

  const { data, error } = await supabase
    .from("business_profiles")
    .insert({ ...payload, owner_id: viewer.id, is_sample: true })
    .select("id")
    .single();
  if (error || !data) {
    return { status: "error", message: "We couldn't create your business profile. Please try again." };
  }

  refresh();
  return { status: "saved", businessId: data.id, at: Date.now() };
}

export async function saveCampaign(_prev: CampaignFormState, formData: FormData): Promise<CampaignFormState> {
  const viewer = await getViewer();
  if (!viewer) return { status: "error", message: "Your session has ended. Please sign in again." };
  if (viewer.isGuest) return { status: "error", message: "Sign in with a real account to manage campaigns." };

  const businessId = String(formData.get("businessId") ?? "");
  if (!UUID.test(businessId)) return { status: "error", message: "Create a business profile first." };

  const campaignId = String(formData.get("campaignId") ?? "");
  const intent = String(formData.get("intent") ?? "submit"); // 'draft' | 'submit'
  const destinationType = String(formData.get("destinationType") ?? "website") as DestinationType;

  const audienceSegments = formData
    .getAll("audienceSegments")
    .map((v) => String(v))
    .filter(Boolean);
  const communityIds = [
    ...new Set(
      formData
        .getAll("communityIds")
        .map((v) => String(v))
        .filter((id) => UUID.test(id)),
    ),
  ];

  const supabase = await createClient();
  if (communityIds.length > 0) {
    const { data: selectedCommunities, error } = await supabase
      .from("communities")
      .select("id")
      .eq("is_sample", true)
      .in("id", communityIds);
    if (error) return { status: "error", message: "We couldn't load sample communities. Please try again." };
    if ((selectedCommunities ?? []).length !== communityIds.length) {
      return {
        status: "error",
        fieldErrors: { communityIds: "Choose sample communities only. Real communities are not available in this prototype." },
      };
    }
  }

  const input: CampaignInput = {
    internalName: clean(formData.get("internalName"), 80),
    headline: clean(formData.get("headline"), 100),
    description: clean(formData.get("description"), 500),
    creativeUrl: clean(formData.get("creativeUrl"), 500),
    promotedItem: clean(formData.get("promotedItem"), 120),
    primaryCategory: String(formData.get("primaryCategory") ?? ""),
    subcategory: clean(formData.get("subcategory"), 60),
    audienceSegments,
    interestTags: parseCsvTags(String(formData.get("interestTags") ?? ""), 12),
    geoTargeting: parseCsvTags(String(formData.get("geoTargeting") ?? ""), 10),
    requiresGeoMatch: formData.get("requiresGeoMatch") === "on",
    serviceArea: clean(formData.get("serviceArea"), 80),
    offerText: clean(formData.get("offerText"), 100),
    startDate: String(formData.get("startDate") ?? ""),
    endDate: String(formData.get("endDate") ?? ""),
    destinationType,
    destinationUrl: String(formData.get("destinationUrl") ?? "").trim(),
    communityIds,
  };

  const { allowed, prohibited } = await loadCategorySets();
  const fieldErrors = validateCampaignInput(input, allowed, prohibited);
  if (intent === "submit" && communityIds.length === 0 && !UUID.test(campaignId)) {
    fieldErrors.communityIds = "Select at least one community to submit this promotion to.";
  }
  if (Object.keys(fieldErrors).length > 0) return { status: "error", fieldErrors };

  const status = intent === "draft" ? "draft" : "submitted";
  const payload = {
    business_id: businessId,
    internal_name: input.internalName,
    headline: input.headline,
    description: input.description,
    creative_url: input.creativeUrl || null,
    promoted_item: input.promotedItem,
    primary_category: input.primaryCategory,
    subcategory: input.subcategory || null,
    audience_segments: input.audienceSegments,
    interest_tags: input.interestTags,
    geo_targeting: input.geoTargeting,
    requires_geo_match: input.requiresGeoMatch,
    service_area: input.serviceArea || null,
    offer_text: input.offerText || null,
    start_date: input.startDate,
    end_date: input.endDate,
    destination_type: input.destinationType,
    destination_url: input.destinationUrl,
    status,
  };

  let savedId = campaignId;
  if (UUID.test(campaignId)) {
    const { data, error } = await supabase
      .from("promotion_campaigns")
      .update(payload)
      .eq("id", campaignId)
      .eq("is_sample", true)
      .select("id");
    if (error || !data?.[0]) {
      return { status: "error", message: "We couldn't update this campaign. Please try again." };
    }
    savedId = data[0].id;
  } else {
    const { data, error } = await supabase
      .from("promotion_campaigns")
      .insert({ ...payload, is_sample: true })
      .select("id")
      .single();
    if (error || !data) {
      return {
        status: "error",
        message: error?.message.includes("prohibited_category")
          ? "Promotions in prohibited categories are not permitted."
          : "We couldn't save this campaign. Please try again.",
      };
    }
    savedId = data.id;
  }

  const relevanceReason = clean(formData.get("relevanceReason"), 300) || null;
  if (communityIds.length > 0) {
    const { error } = await supabase.from("campaign_community_approvals").upsert(
      communityIds.map((communityId) => ({
        campaign_id: savedId,
        community_id: communityId,
        status: "pending",
        relevance_reason: relevanceReason,
      })),
      { onConflict: "campaign_id,community_id", ignoreDuplicates: true },
    );
    if (error) {
      return { status: "error", message: "We couldn't submit this promotion to the sample communities. Please try again." };
    }
  }

  if (UUID.test(campaignId)) {
    redirect(`/business?saved=1`);
  }
  refresh();
  return { status: "saved", campaignId: savedId, at: Date.now() };
}

export async function updateCampaignLifecycle(
  _prev: PromoActionState,
  formData: FormData,
): Promise<PromoActionState> {
  const viewer = await getViewer();
  if (!viewer) return { status: "error", message: "Your session has ended. Please sign in again." };
  if (viewer.isGuest) return { status: "error", message: "Sign in with a GRPLY account to manage campaigns." };
  const campaignId = String(formData.get("campaignId") ?? "");
  const nextStatus = String(formData.get("status") ?? "");
  if (!UUID.test(campaignId) || !["active", "paused", "completed", "submitted"].includes(nextStatus)) {
    return { status: "error", message: "This campaign status could not be updated." };
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("promotion_campaigns")
    .update({ status: nextStatus })
    .eq("id", campaignId)
    .eq("is_sample", true)
    .select("id");
  if (error || !data?.[0]) {
    return { status: "error", message: "We couldn't update this campaign. Please try again." };
  }
  refresh();
  return { status: "done", at: Date.now() };
}

export async function reviewCampaignApproval(
  _prev: PromoActionState,
  formData: FormData,
): Promise<PromoActionState> {
  const viewer = await getViewer();
  if (!viewer) return { status: "error", message: "Your session has ended. Please sign in again." };
  const approvalId = String(formData.get("approvalId") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const reason = clean(formData.get("reason"), 300);
  if (!UUID.test(approvalId)) return { status: "error", message: "Approval record not found." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("review_campaign_approval", {
    p_approval: approvalId,
    p_decision: decision,
    p_reason: reason || undefined,
  });
  if (error) {
    if (error.message.includes("reason_required")) {
      return { status: "error", message: "Please include a short reason for this decision." };
    }
    if (error.message.includes("prohibited_category")) {
      return { status: "error", message: "Prohibited categories cannot be approved." };
    }
    return { status: "error", message: "We couldn't record that decision. Please try again." };
  }
  refresh();
  return { status: "done", at: Date.now() };
}

export async function saveCommunityPromoConfig(
  _prev: PromoActionState,
  formData: FormData,
): Promise<PromoActionState> {
  const viewer = await getViewer();
  if (!viewer?.current || viewer.current.role !== "admin" || !viewer.current.isSample) {
    return { status: "error", message: "Only community admins can update promotion settings." };
  }
  const segments = formData.getAll("segments").map((v) => String(v)).filter(Boolean);
  const maxDaily = Math.max(0, Math.min(10, Number(formData.get("maxDaily") ?? 2) || 2));
  const minGap = Math.max(1, Math.min(20, Number(formData.get("minGap") ?? 5) || 5));

  const supabase = await createClient();
  const { error } = await supabase.from("community_promotion_configs").upsert({
    community_id: viewer.current.id,
    default_audience_segments: segments.length > 0 ? segments : ["residents"],
    max_impressions_per_day: maxDaily,
    min_organic_gap: minGap,
  });
  if (error) return { status: "error", message: "Could not save promotion settings." };
  refresh();
  return { status: "done", at: Date.now() };
}

export async function dismissPromotion(formData: FormData): Promise<void> {
  const viewer = await getViewer();
  if (!viewer) return;
  const campaignId = String(formData.get("campaignId") ?? "");
  const reason = formData.get("reason") === "not_interested" ? "not_interested" : "hidden";
  if (!UUID.test(campaignId)) return;

  const supabase = await createClient();
  await supabase
    .from("member_campaign_dismissals")
    .upsert({ user_id: viewer.id, campaign_id: campaignId, reason });
  refresh();
}
