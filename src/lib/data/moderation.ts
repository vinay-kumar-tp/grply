import "server-only";
import type { ReportTarget } from "@/lib/moderation/rules";
import { createClient } from "@/lib/supabase/server";

export type ReportEntry = {
  id: string;
  reason: string;
  details: string | null;
  status: "open" | "resolved" | "dismissed";
  /** "Today", "Yesterday", "This week" or "Earlier": never a precise time, which could point to who reported. */
  reportedWhen: string;
  closedWhen: string | null;
};

/** Everything reported about one request, reply or profile. Never who reported it. */
export type ReportGroup = {
  key: string;
  targetType: ReportTarget;
  targetId: string;
  title: string | null;
  excerpt: string | null;
  requestId: string | null;
  hidden: boolean;
  person: { id: string; name: string; isAdmin: boolean; isMember: boolean } | null;
  reports: ReportEntry[];
};

/**
 * Reports for a community, through community_reports(): admins of that real
 * community only (anyone else gets nothing), grouped by what was reported.
 */
export async function getReportGroups(communityId: string, open: boolean): Promise<ReportGroup[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("community_reports", { p_community: communityId, p_open: open });
  if (error) throw new Error(`Reports failed: ${error.message}`);

  const groups = new Map<string, ReportGroup>();
  for (const r of data ?? []) {
    const key = `${r.target_type}:${r.target_id}`;
    const group =
      groups.get(key) ??
      ({
        key,
        targetType: r.target_type,
        targetId: r.target_id,
        title: r.target_title,
        excerpt: r.target_excerpt,
        requestId: r.target_request_id,
        hidden: r.target_hidden,
        person: r.target_person_id
          ? {
              id: r.target_person_id,
              name: r.target_person_name ?? "Former member",
              isAdmin: r.target_person_is_admin,
              isMember: r.target_person_is_member,
            }
          : null,
        reports: [],
      } satisfies ReportGroup);
    group.reports.push({
      id: r.report_id,
      reason: r.reason,
      details: r.details,
      status: r.status,
      reportedWhen: r.reported_when,
      closedWhen: r.closed_when,
    });
    groups.set(key, group);
  }
  return [...groups.values()];
}

/** How many things have open reports (for the admin's link on About). */
export async function countOpenReported(communityId: string): Promise<number> {
  return (await getReportGroups(communityId, true)).length;
}

export type ModerationLogEntry = {
  action: string;
  targetType: ReportTarget;
  /** Coarse, like report times. */
  when: string;
  actorName: string | null;
};

/** Recent moderation actions in a community, newest first. Admins of that community only (community_moderation_log). */
export async function getModerationLog(communityId: string): Promise<ModerationLogEntry[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("community_moderation_log", { p_community: communityId });
  return (data ?? []).map((a) => ({
    action: a.action,
    targetType: a.target_type,
    when: a.when_label,
    actorName: a.actor_name,
  }));
}

export type HiddenItem = {
  type: "request" | "reply";
  id: string;
  requestId: string;
  requestTitle: string;
  /** For a reply: whether the request it belongs to is hidden too. */
  requestHidden: boolean;
  body: string | null;
  replyKind: string | null;
  authorName: string | null;
};

/**
 * Everything hidden in a community, in full, so admins can review and unhide
 * it without a report or a link. Admins of that real community only
 * (community_hidden_content returns nothing to anyone else).
 */
export async function getHiddenContent(communityId: string): Promise<HiddenItem[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("community_hidden_content", { p_community: communityId });
  if (error) throw new Error(`Hidden content failed: ${error.message}`);
  return (data ?? []).map((h) => ({
    type: h.content_type === "reply" ? "reply" : "request",
    id: h.content_id,
    requestId: h.request_id,
    requestTitle: h.request_title,
    requestHidden: h.request_hidden,
    body: h.body,
    replyKind: h.reply_kind,
    authorName: h.author_name,
  }));
}
