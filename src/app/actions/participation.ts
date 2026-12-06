"use server";

import { refresh } from "next/cache";
import { getViewer } from "@/lib/data/viewer";
import { cleanReplyInput, validateReply, type ReplyErrors } from "@/lib/replies/validation";
import { createClient } from "@/lib/supabase/server";

export type ReplyFormState =
  | { status: "idle" }
  | { status: "posted"; replyId: string; at: number }
  | { status: "error"; message?: string; fieldErrors?: ReplyErrors };

export type ActionResult = { ok: true } | { ok: false; message: string };

const SIGNED_OUT = "Your session has ended. Please sign in again.";

async function logEvent(name: string, communityId: string, entityId: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("events").insert({ name, community_id: communityId, entity_id: entityId });
  if (error) console.error(`[events] could not record ${name}:`, error.message);
}

/** Post an answer, a recommendation, or an offer to help. */
export async function createReply(_prev: ReplyFormState, formData: FormData): Promise<ReplyFormState> {
  const viewer = await getViewer();
  if (!viewer) return { status: "error", message: SIGNED_OUT };

  const requestId = String(formData.get("requestId") ?? "");
  const input = cleanReplyInput({
    kind: String(formData.get("kind") ?? ""),
    body: String(formData.get("body") ?? ""),
    target: String(formData.get("target") ?? ""),
    recommendedUserId: String(formData.get("recommendedUserId") ?? ""),
    extName: String(formData.get("extName") ?? ""),
    extTrade: String(formData.get("extTrade") ?? ""),
    extArea: String(formData.get("extArea") ?? ""),
  });
  const fieldErrors = validateReply(input);
  if (Object.keys(fieldErrors).length > 0) return { status: "error", fieldErrors };

  const supabase = await createClient();
  const { data: request } = await supabase
    .from("requests")
    .select("id, author_id, community_id, communities(is_sample)")
    .eq("id", requestId)
    .maybeSingle();
  if (!request) return { status: "error", message: "This request isn't available to you." };
  if (request.author_id === viewer.id) {
    return { status: "error", message: "You can't reply to your own request. Edit it, or mark it solved when it's sorted." };
  }

  // Same text from the same person moments ago: a double tap, not a new reply.
  const since = new Date(Date.now() - 2 * 60 * 1000).toISOString();
  const { data: recent } = await supabase
    .from("replies")
    .select("id")
    .eq("request_id", requestId)
    .eq("author_id", viewer.id)
    .eq("body", input.body)
    .gte("created_at", since)
    .limit(1);
  if (recent?.[0]) {
    refresh();
    return { status: "posted", replyId: recent[0].id, at: Date.now() };
  }

  const recommending = input.kind === "recommend";
  const offeringId = input.kind === "offer" ? String(formData.get("offeringId") ?? "") || null : null;
  const { data: reply, error } = await supabase
    .from("replies")
    .insert({
      request_id: requestId,
      author_id: viewer.id,
      kind: input.kind,
      body: input.body,
      recommended_user_id: recommending && input.target === "member" ? input.recommendedUserId : null,
      ext_name: recommending && input.target === "outside" ? input.extName : null,
      ext_trade: recommending && input.target === "outside" ? input.extTrade : null,
      ext_area: recommending && input.target === "outside" ? input.extArea || null : null,
      offering_id: offeringId,
    })
    .select("id")
    .single();

  if (error || !reply) {
    if (error?.message.includes("no_contact_info")) {
      return { status: "error", fieldErrors: { body: "Please leave out phone numbers and email addresses." } };
    }
    if (error?.code === "42501") {
      return { status: "error", message: "Only members of this community can reply, and only to other people's requests." };
    }
    return { status: "error", message: "We couldn't post your reply. Please try again." };
  }

  await logEvent("reply.created", request.community_id, reply.id);

  // Solo demo: the sample asker reacts so a judge can see the full loop.
  // Stored as a simulated vote and labelled as such.
  if (viewer.isGuest && request.communities?.is_sample) {
    const { error: demoError } = await supabase.rpc("demo_sample_helpful", { p_reply: reply.id });
    if (demoError) console.error("[demo] sample helpful vote failed:", demoError.message);
  }

  refresh();
  return { status: "posted", replyId: reply.id, at: Date.now() };
}

/** Helpful: one per person per reply, never your own; tapping again removes it. */
export async function toggleHelpful(replyId: string): Promise<ActionResult> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, message: SIGNED_OUT };

  const supabase = await createClient();
  const { data: removed, error: removeError } = await supabase
    .from("helpful_votes")
    .delete()
    .eq("reply_id", replyId)
    .eq("user_id", viewer.id)
    .select("reply_id");
  if (removeError) return { ok: false, message: "We couldn't update that. Please try again." };

  if (!removed?.length) {
    const { error } = await supabase.from("helpful_votes").insert({ reply_id: replyId, user_id: viewer.id });
    if (error) {
      if (error.code === "23505") {
        refresh();
        return { ok: true };
      }
      return { ok: false, message: "You can't mark your own reply as helpful." };
    }
  }

  refresh();
  return { ok: true };
}

/** The asker marks their request solved, optionally naming the reply that helped. */
export async function markSolved(requestId: string, replyId: string | null): Promise<ActionResult> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, message: SIGNED_OUT };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("requests")
    .update({ status: "solved", solved_reply_id: replyId })
    .eq("id", requestId)
    .eq("author_id", viewer.id)
    .select("community_id");
  if (error) return { ok: false, message: "That reply doesn't belong to this request." };
  if (!data?.[0]) return { ok: false, message: "Only the person who asked can mark this solved." };

  await logEvent("request.solved", data[0].community_id, requestId);
  refresh();
  return { ok: true };
}

/** Reopen: keeps every reply and vote, removes the solved link. */
export async function reopenRequest(requestId: string): Promise<ActionResult> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, message: SIGNED_OUT };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("requests")
    .update({ status: "open", solved_reply_id: null })
    .eq("id", requestId)
    .eq("author_id", viewer.id)
    .select("community_id");
  if (error || !data?.[0]) return { ok: false, message: "Only the person who asked can reopen this." };

  await logEvent("request.reopened", data[0].community_id, requestId);
  refresh();
  return { ok: true };
}

/** Remove your own reply, unless the asker chose it as the solution. */
export async function deleteReply(replyId: string): Promise<ActionResult> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, message: SIGNED_OUT };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("replies")
    .delete()
    .eq("id", replyId)
    .eq("author_id", viewer.id)
    .select("id");
  if (error) return { ok: false, message: "We couldn't remove your reply. Please try again." };
  if (!data?.[0]) return { ok: false, message: "This reply was chosen as the solution, so it stays." };

  refresh();
  return { ok: true };
}
