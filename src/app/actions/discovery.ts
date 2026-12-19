"use server";

import { refresh } from "next/cache";
import { getViewer } from "@/lib/data/viewer";
import { parseDiscoveryUnlockState } from "@/lib/discovery/unlock-contract";
import type { DiscoveryUnlockState } from "@/lib/discovery/types";
import { createClient } from "@/lib/supabase/server";

export type DiscoveryActionState = {
  status: "idle" | "saved" | "error";
  message?: string;
};

export type DiscoveryUnlockActionState = {
  status:
    | "idle"
    | "unlocked"
    | "no_matches"
    | "no_longer_available"
    | "insufficient_credits"
    | "unavailable"
    | "error";
  message?: string;
};

function formText(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function actionError(message: string): DiscoveryActionState {
  const normalized = message.toLowerCase();
  if (normalized.includes("duplicate_pending_request")) {
    return { status: "error", message: "You already have a request awaiting review for this community." };
  }
  if (normalized.includes("community_discovery_requests_one_open_per_community")) {
    return { status: "error", message: "You already have a request awaiting review for this community." };
  }
  if (normalized.includes("request_limit_reached")) {
    return { status: "error", message: "You’ve reached the daily request limit. Try again tomorrow." };
  }
  if (normalized.includes("destination_not_available")) {
    return { status: "error", message: "That community is not currently accepting discovery requests." };
  }
  if (normalized.includes("request_no_longer_eligible")) {
    return { status: "error", message: "This request can no longer be updated. Check that you still belong to your community." };
  }
  if (normalized.includes("request_contact_details") || normalized.includes("response_contact_details")) {
    return { status: "error", message: "Remove phone numbers and email addresses before sending." };
  }
  if (normalized.includes("not_authorized") || normalized.includes("request_not_available")) {
    return { status: "error", message: "You’re not allowed to perform that action." };
  }
  return { status: "error", message: "We couldn’t complete that action. Please check the details and try again." };
}

export async function submitDiscoveryRequest(
  _previous: DiscoveryActionState,
  formData: FormData,
): Promise<DiscoveryActionState> {
  const viewer = await getViewer();
  if (!viewer?.current) return { status: "error", message: "Sign in and select a community before requesting discovery." };

  const destination = formText(formData, "destination");
  const requirement = formText(formData, "requirement");
  const category = formText(formData, "category");
  const purpose = formText(formData, "purpose");
  const collaboration = formText(formData, "collaboration");
  if (!destination || !category || requirement.length < 3 || purpose.length < 10) {
    return { status: "error", message: "Add a community, category, need and short purpose to continue." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_community_discovery_request", {
    p_source: viewer.current.id,
    p_destination: destination,
    p_requirement: requirement,
    p_category_slug: category,
    p_purpose: purpose,
    p_collaboration_details: collaboration || undefined,
  });
  if (error) return actionError(error.message);

  refresh();
  return {
    status: "saved",
    message: "Request sent. It does not give you access to the community or its member profiles.",
  };
}

export async function reviseDiscoveryRequest(
  _previous: DiscoveryActionState,
  formData: FormData,
): Promise<DiscoveryActionState> {
  const request = formText(formData, "request");
  const requirement = formText(formData, "requirement");
  const category = formText(formData, "category");
  const purpose = formText(formData, "purpose");
  const collaboration = formText(formData, "collaboration");
  if (!request || !category || requirement.length < 3 || purpose.length < 10) {
    return { status: "error", message: "Add a category, need and short purpose to continue." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("revise_community_discovery_request", {
    p_request: request,
    p_requirement: requirement,
    p_category_slug: category,
    p_purpose: purpose,
    p_collaboration_details: collaboration || undefined,
  });
  if (error) return actionError(error.message);

  refresh();
  return { status: "saved", message: "Your updated request has been sent for review." };
}

export async function reviewDiscoveryRequest(
  _previous: DiscoveryActionState,
  formData: FormData,
): Promise<DiscoveryActionState> {
  const request = formText(formData, "request");
  const decision = formText(formData, "decision");
  const response = formText(formData, "response");
  if (!request || !decision) return { status: "error", message: "Select a valid request action." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("review_community_discovery_request", {
    p_request: request,
    p_decision: decision,
    p_response_note: response || undefined,
  });
  if (error) return actionError(error.message);

  refresh();
  return { status: "saved", message: "Request status updated." };
}

export async function unlockDiscoveryRequest(
  _previous: DiscoveryUnlockActionState,
  formData: FormData,
): Promise<DiscoveryUnlockActionState> {
  if (!(await getViewer())) {
    return { status: "error", message: "Sign in before unlocking sample profiles." };
  }

  const request = formText(formData, "request");
  if (!request) return { status: "error", message: "Choose an approved discovery request." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("unlock_community_discovery_request", {
    p_request: request,
  });
  if (error) {
    const normalized = error.message.toLowerCase();
    if (
      normalized.includes("discovery_unlock_not_available") ||
      normalized.includes("discovery_not_available") ||
      normalized.includes("discovery_unlock_required")
    ) {
      return {
        status: "unavailable",
        message: "This approval or unlock is no longer available. Check the request status and try again.",
      };
    }
    return { status: "error", message: "We couldn’t complete the sample unlock. Please try again." };
  }

  const result = data?.[0];
  if (!result) {
    return { status: "error", message: "The unlock service returned no result. Please try again." };
  }

  let state: DiscoveryUnlockState;
  try {
    state = parseDiscoveryUnlockState(result.state);
  } catch {
    return { status: "error", message: "The unlock service returned an invalid result. Please try again." };
  }

  refresh();
  switch (state) {
    case "unlocked":
      if (result.unlock_price === null || result.credit_balance === null) {
        return { status: "error", message: "The unlock service returned incomplete credit details." };
      }
      return {
        status: "unlocked",
        message: result.charged
          ? `Unlocked for ${result.unlock_price} simulated credits. ${result.credit_balance} credits remain.`
          : "This request is already unlocked. No credits were used again.",
      };
    case "no_matches":
      return { status: "no_matches", message: "No matching members currently available. No credits were used." };
    case "no_longer_available":
      return {
        status: "no_longer_available",
        message: "No matching members are available now. Member consent or eligibility may have changed.",
      };
    case "insufficient_credits":
      if (result.credit_balance === null) {
        return { status: "error", message: "The unlock service returned incomplete credit details." };
      }
      return {
        status: "insufficient_credits",
        message: `Not enough simulated credits. Your balance is ${result.credit_balance}; nothing was charged.`,
      };
    case "grant_unavailable":
      return {
        status: "unavailable",
        message: "This approval has expired or was revoked. Request approval again to continue.",
      };
    case "demo_only":
      return {
        status: "unavailable",
        message: "Simulated credits are available only in sample communities. No real payment option is enabled.",
      };
    case "available":
    case "entitlement_expired":
      return { status: "error", message: "The unlock is not ready. Refresh the page and review it again." };
  }
}
