"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/data/viewer";
import { CURRENT_COMMUNITY_COOKIE } from "@/lib/demo";
import { cleanRequestInput, validateRequest, type RequestErrors } from "@/lib/requests/validation";
import { createClient } from "@/lib/supabase/server";

export type RequestFormState =
  | { status: "idle" }
  | { status: "error"; message?: string; fieldErrors?: RequestErrors };

type PostgrestError = { code?: string; message?: string } | null;

const SESSION_ENDED: RequestFormState = { status: "error", message: "Your session has ended. Please sign in again." };

/** Turn a database refusal into a message the person can act on. */
function explain(error: PostgrestError, fallback: string): RequestFormState {
  const message = error?.message ?? "";
  if (error?.code === "23514" && message.includes("no_contact_info")) {
    return {
      status: "error",
      fieldErrors: {
        body: "Please remove phone numbers and email addresses. Neighbours reply here, and contact details stay private.",
      },
    };
  }
  if (error?.code === "42501") return { status: "error", message: "You can only post in communities you've joined." };
  return { status: "error", message: fallback };
}

function readInput(formData: FormData) {
  return cleanRequestInput({
    title: String(formData.get("title") ?? ""),
    body: String(formData.get("body") ?? ""),
    category: String(formData.get("category") ?? ""),
  });
}

/** Record what happened. The database marks guest and sample activity as demo. */
async function logEvent(name: string, communityId: string, entityId: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("events").insert({ name, community_id: communityId, entity_id: entityId });
  if (error) console.error(`[events] could not record ${name}:`, error.message);
}

export async function createRequest(_prev: RequestFormState, formData: FormData): Promise<RequestFormState> {
  const viewer = await getViewer();
  if (!viewer) return SESSION_ENDED;

  const input = readInput(formData);
  const fieldErrors = validateRequest(input);
  if (Object.keys(fieldErrors).length > 0) return { status: "error", fieldErrors };

  // Only communities the person belongs to; the database checks this again.
  const communityId = String(formData.get("communityId") ?? "");
  const community = viewer.communities.find((c) => c.id === communityId);
  if (!community) return { status: "error", message: "You can only post in communities you've joined." };

  const supabase = await createClient();

  // A double tap or a slow network can send the same form twice: reuse the
  // request created moments ago instead of posting a duplicate.
  const since = new Date(Date.now() - 2 * 60 * 1000).toISOString();
  const { data: recent } = await supabase
    .from("requests")
    .select("id")
    .eq("author_id", viewer.id)
    .eq("community_id", community.id)
    .eq("title", input.title)
    .gte("created_at", since)
    .limit(1);
  if (recent?.[0]) redirect(`/r/${recent[0].id}?posted=1`);

  const { data, error } = await supabase
    .from("requests")
    .insert({
      community_id: community.id,
      author_id: viewer.id,
      title: input.title,
      body: input.body,
      category_slug: input.category,
    })
    .select("id")
    .single();
  if (error || !data) return explain(error, "We couldn't post your request. Please try again.");

  await logEvent("request.created", community.id, data.id);

  // Solo demo: a sample neighbour whose offering fits gives one labelled,
  // simulated reply, so a judge can try receiving help and solving.
  if (viewer.isGuest && community.isSample && community.role !== "admin") {
    const { error: demoError } = await supabase.rpc("demo_sample_reply", { p_request: data.id });
    if (demoError) console.error("[demo] sample reply failed:", demoError.message);
  }

  (await cookies()).set(CURRENT_COMMUNITY_COOKIE, community.id, {
    path: "/",
    sameSite: "lax",
    httpOnly: true,
    maxAge: 60 * 60 * 24 * 365,
  });
  redirect(`/r/${data.id}?posted=1`);
}

export async function updateRequest(_prev: RequestFormState, formData: FormData): Promise<RequestFormState> {
  const viewer = await getViewer();
  if (!viewer) return SESSION_ENDED;

  const requestId = String(formData.get("requestId") ?? "");
  const input = readInput(formData);
  const fieldErrors = validateRequest(input);
  if (Object.keys(fieldErrors).length > 0) return { status: "error", fieldErrors };

  const supabase = await createClient();
  // Author and community never change on edit: only these three columns are sent,
  // and the database only lets authors update their own requests.
  const { data, error } = await supabase
    .from("requests")
    .update({ title: input.title, body: input.body, category_slug: input.category })
    .eq("id", requestId)
    .eq("author_id", viewer.id)
    .select("id, community_id");
  if (error) return explain(error, "We couldn't save your changes. Please try again.");
  if (!data?.[0]) return { status: "error", message: "You can only edit your own requests." };

  await logEvent("request.edited", data[0].community_id, requestId);
  redirect(`/r/${requestId}?edited=1`);
}

export type DeleteState = { status: "idle" } | { status: "error"; message: string };

export async function deleteRequest(_prev: DeleteState, formData: FormData): Promise<DeleteState> {
  const viewer = await getViewer();
  if (!viewer) return { status: "error", message: "Your session has ended. Please sign in again." };

  const requestId = String(formData.get("requestId") ?? "");
  const supabase = await createClient();

  const { data: before } = await supabase
    .from("requests")
    .select("community_id, author_id")
    .eq("id", requestId)
    .maybeSingle();
  if (!before || before.author_id !== viewer.id) {
    return { status: "error", message: "You can only delete your own requests." };
  }

  // The database refuses this once anyone has replied (even if they replied
  // a second ago), so a reply can never be lost by a stale page.
  const { data, error } = await supabase
    .from("requests")
    .delete()
    .eq("id", requestId)
    .eq("author_id", viewer.id)
    .select("id");
  if (error) return { status: "error", message: "We couldn't delete this request. Please try again." };
  if (!data?.[0]) {
    return {
      status: "error",
      message: "A neighbour has just replied, so this discussion now stays. Refresh to see their reply.",
    };
  }

  await logEvent("request.deleted", before.community_id, requestId);
  redirect("/community?deleted=1");
}
