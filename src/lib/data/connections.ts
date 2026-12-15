import "server-only";
import { cache } from "react";
import { whyConnect, type Reason } from "@/lib/connections/reasons";
import {
  COOLDOWN_DAYS,
  DAILY_LIMIT,
  nextRequestAllowed,
  type ConnectionState,
  type ContactMethod,
  type SentRequest,
} from "@/lib/connections/rules";
import { createClient } from "@/lib/supabase/server";
import type { Viewer } from "./viewer";

export type { ConnectionState };

const NONE: ConnectionState = { kind: "none" };
const DAY = 24 * 3600 * 1000;
const cooldownStart = () => new Date(Date.now() - COOLDOWN_DAYS * DAY).toISOString();

/**
 * Connection state with each of the given people. Row-level security only
 * returns the viewer's own requests and blocks, so this never learns anything
 * about the other person beyond what the viewer already saw. Whether a new
 * request is possible mirrors send_connection_request (which still decides):
 * a recent removal by them, a recent decline or too many requests to them,
 * or too many requests today. A block by the other person is never visible
 * here, by design; sending then gets the usual "not right now".
 */
export async function getConnectionStates(viewer: Viewer, others: string[]): Promise<Map<string, ConnectionState>> {
  const states = new Map<string, ConnectionState>();
  const ids = [...new Set(others)].filter((id) => id !== viewer.id);
  if (ids.length === 0) return states;

  const supabase = await createClient();
  const list = ids.join(",");
  const since = cooldownStart();
  const [{ data: requests }, { data: removals }, { data: blocks }, { data: sent }, { count: today }] = await Promise.all([
    supabase
      .from("connection_requests")
      .select("id, from_user, to_user, status, responded_at, created_at")
      .in("status", ["pending", "accepted"])
      .or(`and(from_user.eq.${viewer.id},to_user.in.(${list})),and(to_user.eq.${viewer.id},from_user.in.(${list}))`),
    // Connections they removed recently (rows the viewer is part of, by RLS).
    supabase
      .from("connection_requests")
      .select("removed_by, removed_at")
      .eq("status", "removed")
      .in("removed_by", ids)
      .gte("removed_at", since),
    supabase.from("member_blocks").select("blocked_id").in("blocked_id", ids),
    // The viewer's own recent requests to these people (declines and the per-person limit).
    supabase
      .from("connection_requests")
      .select("to_user, status, created_at, responded_at")
      .eq("from_user", viewer.id)
      .in("to_user", ids)
      .or(`created_at.gte.${since},and(status.eq.declined,responded_at.gte.${since})`),
    // The viewer's own new requests in the last 24 hours (the daily limit).
    supabase
      .from("connection_requests")
      .select("id", { count: "exact", head: true })
      .eq("from_user", viewer.id)
      .eq("is_simulated", false)
      .gte("created_at", new Date(Date.now() - DAY).toISOString()),
  ]);

  for (const r of requests ?? []) {
    const other = r.from_user === viewer.id ? r.to_user : r.from_user;
    states.set(
      other,
      r.status === "accepted"
        ? { kind: "connected", requestId: r.id, since: r.responded_at ?? r.created_at }
        : r.from_user === viewer.id
          ? { kind: "requested", requestId: r.id }
          : { kind: "incoming", requestId: r.id },
    );
  }
  for (const r of removals ?? []) {
    if (!r.removed_by || !r.removed_at || states.has(r.removed_by)) continue;
    states.set(r.removed_by, { kind: "cooldown", until: new Date(Date.parse(r.removed_at) + COOLDOWN_DAYS * DAY).toISOString() });
  }
  const sentTo = new Map<string, SentRequest[]>();
  for (const r of sent ?? []) {
    const list = sentTo.get(r.to_user) ?? [];
    list.push({ status: r.status, createdAt: r.created_at, respondedAt: r.responded_at });
    sentTo.set(r.to_user, list);
  }
  for (const id of ids) {
    if (states.has(id)) continue;
    const until = nextRequestAllowed(sentTo.get(id) ?? []);
    if (until) states.set(id, { kind: "wait", until });
    else if ((today ?? 0) >= DAILY_LIMIT) states.set(id, { kind: "limited" });
  }
  for (const b of blocks ?? []) states.set(b.blocked_id, { kind: "blocked" });
  return states;
}

export async function getConnectionState(viewer: Viewer, other: string): Promise<ConnectionState> {
  return (await getConnectionStates(viewer, [other])).get(other) ?? NONE;
}

export type ConnectionPerson = {
  id: string;
  name: string;
  avatarUrl: string | null;
  headline: string | null;
  locality: string | null;
  isSample: boolean;
  /**
   * False across communities: only the card (first name and initial, photo)
   * and the offerings they show other communities, never the profile.
   */
  profileVisible: boolean;
  /** Across communities: the offerings they show other communities. */
  externalOfferings: string[];
};

export type ConnectionItem = {
  requestId: string;
  person: ConnectionPerson;
  note: string | null;
  communityName: string | null;
  offeringLabel: string | null;
  createdAt: string;
  respondedAt: string | null;
  status: "pending" | "accepted" | "declined" | "withdrawn" | "removed";
  isSimulated: boolean;
  /** The request (and reply) that prompted it, when the viewer may see that request. */
  requestContext: { id: string; title: string } | null;
  /** For ended connections: whether the viewer was the one who removed it. */
  removedByMe: boolean;
  /** Between people in different communities (Phase 4A). */
  crossCommunity: boolean;
  removedAt: string | null;
};

export type SharedContact = { method: ContactMethod; value: string };

export type Inbox = {
  incoming: ConnectionItem[];
  sent: ConnectionItem[];
  connected: (ConnectionItem & { contact: SharedContact | null })[];
  /** Connections removed in the last 30 days (latest per person). */
  ended: ConnectionItem[];
};

/**
 * Everything for the Connections page: requests to the viewer, requests they
 * sent (pending, and "not accepted" for 30 days), and accepted connections
 * with the contact each person chose to share. Contact details come only
 * from connection_contacts(), which re-checks the connection every time.
 */
export async function getInbox(viewer: Viewer): Promise<Inbox> {
  const supabase = await createClient();
  const since = cooldownStart();

  const { data: rows, error } = await supabase
    .from("connection_requests")
    .select(
      "id, from_user, to_user, status, note, context_community_id, context_offering_id, context_request_id, created_at, responded_at, is_simulated, removed_by, removed_at, scope",
    )
    // Row-level security returns only requests the viewer sent or received.
    .or(
      `status.in.(pending,accepted),and(status.eq.declined,responded_at.gte.${since}),and(status.eq.removed,removed_at.gte.${since})`,
    )
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Connections failed: ${error.message}`);

  const list = rows ?? [];
  const otherIds = [...new Set(list.map((r) => (r.from_user === viewer.id ? r.to_user : r.from_user)))];
  const offeringIds = [...new Set(list.map((r) => r.context_offering_id).filter((id): id is string => Boolean(id)))];
  const acceptedIds = list.filter((r) => r.status === "accepted").map((r) => (r.from_user === viewer.id ? r.to_user : r.from_user));
  const requestIds = [...new Set(list.map((r) => r.context_request_id).filter((id): id is string => Boolean(id)))];

  const [{ data: profiles }, { data: offerings }, { data: contacts }, { data: requests }] = await Promise.all([
    otherIds.length
      ? supabase.from("profiles").select("id, display_name, avatar_url, headline, locality").in("id", otherIds)
      : Promise.resolve({ data: [] }),
    offeringIds.length
      ? supabase.from("offerings").select("id, label").in("id", offeringIds)
      : Promise.resolve({ data: [] }),
    acceptedIds.length
      ? supabase.rpc("connection_contacts", { p_users: acceptedIds })
      : Promise.resolve({ data: [] }),
    // Titles only for requests the viewer may see (RLS); others show no context.
    requestIds.length
      ? supabase.from("requests").select("id, title").in("id", requestIds)
      : Promise.resolve({ data: [] }),
  ]);

  const people = new Map<string, { id: string; display_name: string; avatar_url: string | null; headline: string | null; locality: string | null }>(
    (profiles ?? []).map((p) => [p.id, p]),
  );
  // Across communities, the person you asked keeps their profile private until
  // they accept: just their first name, initial and photo.
  const unseen = otherIds.filter((id) => !people.has(id));
  const cardOnly = new Set<string>();
  const external = new Map<string, string[]>();
  if (unseen.length) {
    const [{ data: cards }, { data: shown }] = await Promise.all([
      supabase.rpc("connection_people", { p_users: unseen }),
      // Row-level security returns only offerings marked for other communities, and only while pending or connected.
      supabase.from("offerings").select("user_id, label").in("user_id", unseen).eq("visibility", "external").order("created_at"),
    ]);
    for (const c of cards ?? []) {
      cardOnly.add(c.user_id);
      people.set(c.user_id, { id: c.user_id, display_name: c.display_name, avatar_url: c.avatar_url, headline: null, locality: null });
    }
    for (const o of shown ?? []) external.set(o.user_id, [...(external.get(o.user_id) ?? []), o.label]);
  }
  const offeringLabels = new Map((offerings ?? []).map((o) => [o.id, o.label]));
  const communityNames = new Map(viewer.communities.map((c) => [c.id, c.name]));
  const contactsBy = new Map((contacts ?? []).map((c) => [c.user_id, { method: c.method, value: c.value }]));
  const titles = new Map((requests ?? []).map((r) => [r.id, r.title]));

  const inbox: Inbox = { incoming: [], sent: [], connected: [], ended: [] };
  const seen = new Set<string>(); // newest row per person first
  for (const r of list) {
    const otherId = r.from_user === viewer.id ? r.to_user : r.from_user;
    const latest = !seen.has(otherId);
    seen.add(otherId);
    const p = people.get(otherId);
    // Someone the viewer can no longer see (left every shared community before
    // anything was accepted) is left out rather than shown half-empty.
    if (!p) continue;
    const item: ConnectionItem = {
      requestId: r.id,
      person: {
        id: p.id,
        name: p.display_name,
        avatarUrl: p.avatar_url,
        headline: p.headline,
        locality: p.locality,
        // Guests only ever meet sample neighbours; real members never do.
        isSample: viewer.isGuest,
        profileVisible: !cardOnly.has(p.id),
        externalOfferings: external.get(p.id) ?? [],
      },
      note: r.note,
      communityName: r.context_community_id ? (communityNames.get(r.context_community_id) ?? null) : null,
      offeringLabel: r.context_offering_id ? (offeringLabels.get(r.context_offering_id) ?? null) : null,
      createdAt: r.created_at,
      respondedAt: r.responded_at,
      status: r.status,
      isSimulated: r.is_simulated,
      requestContext:
        r.context_request_id && titles.has(r.context_request_id)
          ? { id: r.context_request_id, title: titles.get(r.context_request_id)! }
          : null,
      removedByMe: r.removed_by === viewer.id,
      crossCommunity: r.scope === "cross_community",
      removedAt: r.removed_at,
    };
    if (r.status === "removed") {
      // Only if nothing newer happened between the two of them since.
      if (latest) inbox.ended.push(item);
    } else if (r.status === "accepted") inbox.connected.push({ ...item, contact: contactsBy.get(otherId) ?? null });
    else if (r.to_user === viewer.id && r.status === "pending") inbox.incoming.push(item);
    else if (r.from_user === viewer.id) inbox.sent.push(item);
  }
  inbox.connected.sort((a, b) => (b.respondedAt ?? b.createdAt).localeCompare(a.respondedAt ?? a.createdAt));
  return inbox;
}

/** The contact a connection chose to share with the viewer, if any (re-checked every call). */
export async function getSharedContact(personId: string): Promise<SharedContact | null> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("connection_contacts", { p_users: [personId] });
  const row = data?.[0];
  return row ? { method: row.method, value: row.value } : null;
}

/**
 * "Why connect?" reasons between the viewer and one person. Every query runs
 * with the viewer's own permissions, so only requests and replies they may
 * see are used; hidden and other communities' content never appears.
 */
export async function getWhyConnect(
  viewer: Viewer,
  person: { id: string; offerings: { label: string; kind: string; categorySlug: string | null; visibility: string }[] },
): Promise<Reason[]> {
  const supabase = await createClient();
  const [{ data: mine }, { data: theirs }] = await Promise.all([
    supabase
      .from("requests")
      .select("id, title, body, status, category_slug, solved_reply_id")
      .eq("author_id", viewer.id)
      .eq("is_hidden", false)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("requests")
      .select("id, title")
      .eq("author_id", person.id)
      .eq("is_hidden", false)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);
  const myIds = (mine ?? []).map((r) => r.id);
  const theirIds = (theirs ?? []).map((r) => r.id);

  const none = Promise.resolve({ data: [] as never[] });
  const [{ data: theirReplies }, { data: recommended }, { data: myReplies }] = await Promise.all([
    myIds.length
      ? supabase.from("replies").select("id, request_id, kind, is_simulated").eq("author_id", person.id).eq("is_hidden", false).in("request_id", myIds)
      : none,
    myIds.length
      ? supabase
          .from("replies")
          .select("id, request_id, kind, is_simulated")
          .eq("recommended_user_id", person.id)
          .neq("author_id", person.id)
          .eq("is_hidden", false)
          .in("request_id", myIds)
      : none,
    theirIds.length
      ? supabase.from("replies").select("request_id").eq("author_id", viewer.id).eq("is_hidden", false).in("request_id", theirIds)
      : none,
  ]);

  return whyConnect({
    personId: person.id,
    myRequests: (mine ?? []).map((r) => ({
      id: r.id,
      title: r.title,
      body: r.body,
      status: r.status,
      categorySlug: r.category_slug,
      solvedReplyId: r.solved_reply_id,
    })),
    theirRepliesOnMine: (theirReplies ?? []).map((r) => ({ id: r.id, requestId: r.request_id, kind: r.kind, isSimulated: r.is_simulated })),
    recommendedOnMine: (recommended ?? []).map((r) => ({ id: r.id, requestId: r.request_id, kind: r.kind, isSimulated: r.is_simulated })),
    theirRequests: theirs ?? [],
    myRepliesOnTheirs: (myReplies ?? []).map((r) => ({ requestId: r.request_id })),
    // Visible offerings only (RLS already hides hidden ones from others).
    theirOfferings: person.offerings.filter((o) => o.visibility !== "hidden"),
  });
}

/** How many people are waiting for the viewer's answer. */
export const countIncoming = cache(async (viewerId: string) => {
  const supabase = await createClient();
  const { count } = await supabase
    .from("connection_requests")
    .select("id", { count: "exact", head: true })
    .eq("to_user", viewerId)
    .eq("status", "pending");
  return count ?? 0;
});
