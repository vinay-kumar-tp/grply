import "server-only";
import { cache } from "react";
import type { ConnectionState, ContactMethod } from "@/lib/connections/rules";
import { createClient } from "@/lib/supabase/server";
import type { Viewer } from "./viewer";

export type { ConnectionState };

const NONE: ConnectionState = { kind: "none" };

/**
 * Connection state with each of the given people, in one round trip each for
 * requests and blocks. Row-level security only returns the viewer's own.
 */
export async function getConnectionStates(viewer: Viewer, others: string[]): Promise<Map<string, ConnectionState>> {
  const states = new Map<string, ConnectionState>();
  const ids = [...new Set(others)].filter((id) => id !== viewer.id);
  if (ids.length === 0) return states;

  const supabase = await createClient();
  const list = ids.join(",");
  const [{ data: requests }, { data: blocks }] = await Promise.all([
    supabase
      .from("connection_requests")
      .select("id, from_user, to_user, status, responded_at, created_at")
      .in("status", ["pending", "accepted"])
      .or(`and(from_user.eq.${viewer.id},to_user.in.(${list})),and(to_user.eq.${viewer.id},from_user.in.(${list}))`),
    supabase.from("member_blocks").select("blocked_id").in("blocked_id", ids),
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
};

export type ConnectionItem = {
  requestId: string;
  person: ConnectionPerson;
  note: string | null;
  communityName: string | null;
  offeringLabel: string | null;
  createdAt: string;
  respondedAt: string | null;
  status: "pending" | "accepted" | "declined" | "withdrawn";
  isSimulated: boolean;
};

export type SharedContact = { method: ContactMethod; value: string };

export type Inbox = {
  incoming: ConnectionItem[];
  sent: ConnectionItem[];
  connected: (ConnectionItem & { contact: SharedContact | null })[];
};

/**
 * Everything for the Connections page: requests to the viewer, requests they
 * sent (pending, and "not accepted" for 30 days), and accepted connections
 * with the contact each person chose to share. Contact details come only
 * from connection_contacts(), which re-checks the connection every time.
 */
export async function getInbox(viewer: Viewer): Promise<Inbox> {
  const supabase = await createClient();
  const since = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();

  const { data: rows, error } = await supabase
    .from("connection_requests")
    .select("id, from_user, to_user, status, note, context_community_id, context_offering_id, created_at, responded_at, is_simulated")
    // Row-level security returns only requests the viewer sent or received.
    .or(`status.in.(pending,accepted),and(status.eq.declined,responded_at.gte.${since})`)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Connections failed: ${error.message}`);

  const list = rows ?? [];
  const otherIds = [...new Set(list.map((r) => (r.from_user === viewer.id ? r.to_user : r.from_user)))];
  const offeringIds = [...new Set(list.map((r) => r.context_offering_id).filter((id): id is string => Boolean(id)))];
  const acceptedIds = list.filter((r) => r.status === "accepted").map((r) => (r.from_user === viewer.id ? r.to_user : r.from_user));

  const [{ data: profiles }, { data: offerings }, { data: contacts }] = await Promise.all([
    otherIds.length
      ? supabase.from("profiles").select("id, display_name, avatar_url, headline, locality").in("id", otherIds)
      : Promise.resolve({ data: [] }),
    offeringIds.length
      ? supabase.from("offerings").select("id, label").in("id", offeringIds)
      : Promise.resolve({ data: [] }),
    acceptedIds.length
      ? supabase.rpc("connection_contacts", { p_users: acceptedIds })
      : Promise.resolve({ data: [] }),
  ]);

  const people = new Map((profiles ?? []).map((p) => [p.id, p]));
  const offeringLabels = new Map((offerings ?? []).map((o) => [o.id, o.label]));
  const communityNames = new Map(viewer.communities.map((c) => [c.id, c.name]));
  const contactsBy = new Map((contacts ?? []).map((c) => [c.user_id, { method: c.method, value: c.value }]));

  const inbox: Inbox = { incoming: [], sent: [], connected: [] };
  for (const r of list) {
    const otherId = r.from_user === viewer.id ? r.to_user : r.from_user;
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
      },
      note: r.note,
      communityName: r.context_community_id ? (communityNames.get(r.context_community_id) ?? null) : null,
      offeringLabel: r.context_offering_id ? (offeringLabels.get(r.context_offering_id) ?? null) : null,
      createdAt: r.created_at,
      respondedAt: r.responded_at,
      status: r.status,
      isSimulated: r.is_simulated,
    };
    if (r.status === "accepted") inbox.connected.push({ ...item, contact: contactsBy.get(otherId) ?? null });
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
