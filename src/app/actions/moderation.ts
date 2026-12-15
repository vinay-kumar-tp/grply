"use server";

import { refresh } from "next/cache";
import type { AnswerState } from "@/app/actions/connections";
import { detailsError, isReason, moderationCode, moderationMessage } from "@/lib/moderation/rules";
import { getViewer } from "@/lib/data/viewer";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const idFrom = (formData: FormData, key: string) => {
  const value = String(formData.get(key) ?? "");
  return UUID.test(value) ? value : null;
};

export type ReportState =
  | { status: "idle" }
  | { status: "sent" }
  | { status: "error"; message: string; field?: "reason" | "details" };

/**
 * Report a request, a reply or a profile. The database checks everything
 * (who can report what, duplicates, the daily limit) and never tells the
 * people being reported, or the admins, who reported.
 */
export async function reportContent(_prev: ReportState, formData: FormData): Promise<ReportState> {
  const viewer = await getViewer();
  if (!viewer) return { status: "error", message: moderationMessage("not_signed_in") };
  if (viewer.isGuest) return { status: "error", message: moderationMessage("not_allowed") };

  const type = String(formData.get("type") ?? "");
  const target = idFrom(formData, "target");
  const reason = formData.get("reason");
  const details = String(formData.get("details") ?? "").trim();
  if (!target || !["request", "reply", "profile"].includes(type)) {
    return { status: "error", message: moderationMessage("not_found") };
  }
  if (!isReason(reason)) return { status: "error", message: moderationMessage("bad_reason"), field: "reason" };
  const problem = detailsError(details);
  if (problem) return { status: "error", message: problem, field: "details" };

  const supabase = await createClient();
  const { error } = await supabase.rpc("report_content", {
    p_type: type,
    p_target: target,
    p_reason: reason,
    p_details: details || undefined,
    p_community: idFrom(formData, "community") ?? undefined,
  });
  if (error) {
    const code = moderationCode(error.message);
    return {
      status: "error",
      message: moderationMessage(code),
      field: code === "details_contact" || code === "details_too_long" ? "details" : undefined,
    };
  }
  return { status: "sent" };
}

async function run(call: () => PromiseLike<{ error: { message: string } | null }>): Promise<AnswerState> {
  const viewer = await getViewer();
  if (!viewer) return { status: "error", message: moderationMessage("not_signed_in") };
  const { error } = await call();
  if (error) return { status: "error", message: moderationMessage(moderationCode(error.message)) };
  refresh();
  return { status: "done" };
}

/** Admins: hide or unhide a request or reply in their community. */
export async function setContentHidden(_prev: AnswerState, formData: FormData): Promise<AnswerState> {
  const type = String(formData.get("type") ?? "");
  const target = idFrom(formData, "target");
  if (!target || !["request", "reply"].includes(type)) return { status: "error", message: moderationMessage("not_found") };
  const supabase = await createClient();
  return run(() =>
    supabase.rpc("set_content_hidden", { p_type: type, p_target: target, p_hidden: formData.get("hidden") === "true" }),
  );
}

/** Admins: close every open report on one target, as resolved or dismissed. */
export async function closeReports(_prev: AnswerState, formData: FormData): Promise<AnswerState> {
  const ids = String(formData.get("reports") ?? "")
    .split(",")
    .filter((id) => UUID.test(id))
    .slice(0, 50);
  if (ids.length === 0) return { status: "error", message: moderationMessage("not_found") };
  const dismiss = formData.get("dismiss") === "true";
  const supabase = await createClient();
  return run(async () => {
    for (const id of ids) {
      const { error } = await supabase.rpc("resolve_report", { p_report: id, p_dismiss: dismiss });
      if (error && moderationCode(error.message) !== "not_open") return { error };
    }
    return { error: null };
  });
}

/** Admins: remove an ordinary member. They can't rejoin unless the team restores them. */
export async function removeMember(_prev: AnswerState, formData: FormData): Promise<AnswerState> {
  const community = idFrom(formData, "community");
  const user = idFrom(formData, "userId");
  if (!community || !user) return { status: "error", message: moderationMessage("not_found") };
  const supabase = await createClient();
  return run(() => supabase.rpc("remove_member", { p_community: community, p_user: user }));
}
