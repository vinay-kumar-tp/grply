"use server";

import { refresh } from "next/cache";
import { cleanNote, noteError, refusalFrom, refusalMessage } from "@/lib/connections/rules";
import { getViewer } from "@/lib/data/viewer";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SIGNED_OUT = "Your session has ended. Please sign in again.";

const idFrom = (formData: FormData, key: string) => {
  const value = String(formData.get(key) ?? "");
  return UUID.test(value) ? value : null;
};
const firstName = (formData: FormData) => String(formData.get("name") ?? "").split(" ")[0] || undefined;

export type SendState =
  | { status: "idle" }
  | { status: "sent" }
  | { status: "exists"; outcome: "already_requested" | "they_requested" | "already_connected" }
  | { status: "error"; message: string; field?: "note" };

/** Ask a fellow member to connect, with an optional note. */
export async function sendConnectionRequest(_prev: SendState, formData: FormData): Promise<SendState> {
  const viewer = await getViewer();
  if (!viewer) return { status: "error", message: SIGNED_OUT };

  const to = idFrom(formData, "to");
  if (!to) return { status: "error", message: refusalMessage(null) };
  const note = cleanNote(String(formData.get("note") ?? ""));
  const problem = noteError(note);
  if (problem) return { status: "error", message: problem, field: "note" };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("send_connection_request", {
    p_to: to,
    p_note: note || undefined,
    p_community: idFrom(formData, "community") ?? undefined,
    p_offering: idFrom(formData, "offering") ?? undefined,
    // Checked in the database: the reply must belong to the request, which the
    // sender must be able to see, and be by (or recommend) the person asked.
    p_request: idFrom(formData, "request") ?? undefined,
    p_reply: idFrom(formData, "reply") ?? undefined,
    p_discovery_request: idFrom(formData, "discoveryRequest") ?? undefined,
  });
  if (error) {
    const code = refusalFrom(error.message);
    return {
      status: "error",
      message: refusalMessage(code, firstName(formData)),
      field: code === "note_contact" || code === "note_too_long" ? "note" : undefined,
    };
  }

  refresh();
  const outcome = data?.[0]?.outcome;
  if (outcome === "already_requested" || outcome === "they_requested" || outcome === "already_connected") {
    return { status: "exists", outcome };
  }
  return { status: "sent" };
}

export type AnswerState = { status: "idle" } | { status: "done" } | { status: "error"; message: string };

async function runAnswer(call: () => PromiseLike<{ error: { message: string } | null }>): Promise<AnswerState> {
  const viewer = await getViewer();
  if (!viewer) return { status: "error", message: SIGNED_OUT };
  const { error } = await call();
  if (error) return { status: "error", message: refusalMessage(refusalFrom(error.message)) };
  refresh();
  return { status: "done" };
}

/** Accept or decline a request sent to you. */
export async function answerConnectionRequest(_prev: AnswerState, formData: FormData): Promise<AnswerState> {
  const id = idFrom(formData, "requestId");
  const accept = formData.get("answer") === "accept";
  if (!id) return { status: "error", message: refusalMessage("not_found") };
  const supabase = await createClient();
  return runAnswer(() => supabase.rpc("respond_connection_request", { p_request: id, p_accept: accept }));
}

/** Withdraw a request you sent, while it's still waiting. */
export async function withdrawConnectionRequest(_prev: AnswerState, formData: FormData): Promise<AnswerState> {
  const id = idFrom(formData, "requestId");
  if (!id) return { status: "error", message: refusalMessage("not_found") };
  const supabase = await createClient();
  return runAnswer(() => supabase.rpc("withdraw_connection_request", { p_request: id }));
}

/** Block a member: ends any request or connection between you; they aren't told. */
export async function blockMember(_prev: AnswerState, formData: FormData): Promise<AnswerState> {
  const id = idFrom(formData, "userId");
  if (!id) return { status: "error", message: refusalMessage("not_found") };
  const supabase = await createClient();
  return runAnswer(() => supabase.rpc("block_member", { p_user: id }));
}

/** End an accepted connection without blocking. They can't ask you again for 30 days. */
export async function removeConnection(_prev: AnswerState, formData: FormData): Promise<AnswerState> {
  const id = idFrom(formData, "userId");
  if (!id) return { status: "error", message: refusalMessage("not_connected") };
  const supabase = await createClient();
  return runAnswer(() => supabase.rpc("remove_connection", { p_user: id }));
}

export async function unblockMember(_prev: AnswerState, formData: FormData): Promise<AnswerState> {
  const id = idFrom(formData, "userId");
  if (!id) return { status: "error", message: refusalMessage("not_found") };
  const supabase = await createClient();
  return runAnswer(() => supabase.rpc("unblock_member", { p_user: id }));
}

/** Demo only: a sample neighbour answers the guest's request (marked simulated). */
export async function simulateSampleAnswer(_prev: AnswerState, formData: FormData): Promise<AnswerState> {
  const viewer = await getViewer();
  if (!viewer?.isGuest) return { status: "error", message: "Simulated replies are only part of the demo." };
  const id = idFrom(formData, "requestId");
  if (!id) return { status: "error", message: refusalMessage("not_found") };
  const supabase = await createClient();
  return runAnswer(() =>
    supabase.rpc("demo_sample_connection_response", { p_request: id, p_accept: formData.get("answer") === "accept" }),
  );
}

/** Demo only: a sample neighbour asks to connect with the guest. */
export async function simulateIncomingRequest(): Promise<AnswerState> {
  const viewer = await getViewer();
  if (!viewer?.isGuest) return { status: "error", message: "Simulated requests are only part of the demo." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("demo_sample_connection_request");
  if (error) return { status: "error", message: refusalMessage(null) };
  if (!data) return { status: "error", message: "Every sample neighbour has already been in touch with you." };
  refresh();
  return { status: "done" };
}
