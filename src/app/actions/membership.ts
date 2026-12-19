"use server";

import { cookies } from "next/headers";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/data/viewer";
import { CURRENT_COMMUNITY_COOKIE } from "@/lib/demo";
import { MAX_UPLOAD_ROWS, type RosterRow } from "@/lib/roster/parse";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export type ActionState = { status: "idle" } | { status: "saved"; message: string; at: number } | { status: "error"; message: string };

const KINDS = ["residential", "interest", "marketplace", "professional"] as const;

export async function startGuestCommunityDemo() {
  if (process.env.GRPLY_PRIVATE_DEMO !== "true") redirect("/sign-in");
  if (!isSupabaseConfigured()) redirect("/community/new?error=not-configured");
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) {
    const { error } = await supabase.auth.signInAnonymously();
    if (error) redirect("/community/new?error=guest");
  }
  redirect("/community/new");
}

const requestErrors: Record<string, string> = {
  GRP01: "That invite code isn't valid any more. Ask the admin for a new link.",
  GRP03: "Guests can't join real communities. Sign in first.",
  GRP04: "You can't join this community. Please contact its admin.",
  GRP06: "Enter a valid 10-digit Indian mobile number.",
  GRP07: "You're already a member of this community.",
  GRP08: "You've sent too many requests, or this one was declined recently. Try again tomorrow.",
  GRP10: "This community doesn't need approval. Use the Join button.",
};

export async function createCommunity(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const name = String(formData.get("name") ?? "").trim();
  const kind = String(formData.get("kind") ?? "");
  const locality = String(formData.get("locality") ?? "").trim();
  const city = String(formData.get("city") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();

  if (name.length < 3 || name.length > 60) return { status: "error", message: "Give your community a name of 3 to 60 characters." };
  if (!KINDS.includes(kind as (typeof KINDS)[number])) return { status: "error", message: "Choose what kind of community this is." };
  if (!locality || !city) return { status: "error", message: "Add the locality and city." };
  if (description.length > 300) return { status: "error", message: "Keep the description under 300 characters." };

  const viewer = await getViewer();
  if (!viewer) return { status: "error", message: "Your session has ended. Please sign in again." };
  if (viewer.isGuest && process.env.GRPLY_PRIVATE_DEMO !== "true") {
    return { status: "error", message: "Guests can't create communities. Sign in with your email first." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc(viewer.isGuest ? "create_guest_demo_community" : "create_community", {
    p_name: name,
    p_description: description,
    p_kind: kind,
    p_locality: locality,
    p_city: city,
  });
  if (error || !data) {
    if (error?.code === "GRP09") return { status: "error", message: "You can create up to 3 communities for now." };
    if (viewer.isGuest && error?.code === "42501") {
      return { status: "error", message: "Demo community creation isn't enabled on this copy of GRPLY." };
    }
    return { status: "error", message: "We couldn't create the community. Please try again." };
  }

  (await cookies()).set(CURRENT_COMMUNITY_COOKIE, data, {
    path: "/",
    sameSite: "lax",
    httpOnly: true,
    maxAge: 60 * 60 * 24 * 365,
  });
  redirect("/community/about?created=1");
}

export async function requestToJoin(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  const phone = String(formData.get("phone") ?? "");
  const note = String(formData.get("note") ?? "");
  if (!/^[A-Z0-9]{6,12}$/.test(code)) return { status: "error", message: requestErrors.GRP01 };

  const supabase = await createClient();
  const { error } = await supabase.rpc("request_to_join", { p_code: code, p_phone: phone, p_note: note });
  if (error) return { status: "error", message: requestErrors[error.code] ?? "We couldn't send your request. Please try again." };

  refresh();
  return { status: "saved", message: "Request sent", at: Date.now() };
}

export async function cancelJoinRequest(formData: FormData) {
  const id = String(formData.get("requestId") ?? "");
  const supabase = await createClient();
  await supabase.rpc("cancel_join_request", { p_request: id });
  refresh();
}

/** Admin accepts or rejects. The database re-checks that the caller is an admin of the request's community. */
export async function reviewJoinRequest(formData: FormData) {
  const id = String(formData.get("requestId") ?? "");
  const decision = formData.get("decision") === "approve" ? "approve" : "reject";
  const supabase = await createClient();
  await supabase.rpc("review_join_request", { p_request: id, p_decision: decision });
  refresh();
}

const rosterErrors: Record<string, string> = {
  "42501": "Only a community admin can manage the member list.",
  GRP12: "Sample communities don't have a member list.",
  GRP13: "Confirm you have permission to use this list.",
  GRP14: "That list is too large. Upload up to 2,000 rows at a time.",
};

export async function importRoster(rows: RosterRow[], attested: boolean): Promise<ActionState> {
  const viewer = await getViewer();
  if (!viewer?.current || viewer.current.role !== "admin") return { status: "error", message: rosterErrors["42501"] };
  if (!Array.isArray(rows) || rows.length === 0) return { status: "error", message: "No rows found in that file." };
  if (rows.length > MAX_UPLOAD_ROWS) return { status: "error", message: rosterErrors.GRP14 };

  const clean = rows.map((r) => ({ name: String(r?.name ?? "").slice(0, 80), phone: String(r?.phone ?? "").slice(0, 32) }));
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("import_community_roster", {
    p_community: viewer.current.id,
    p_rows: clean,
    p_attest: attested,
  });
  if (error || !data?.[0]) return { status: "error", message: rosterErrors[error?.code ?? ""] ?? "We couldn't import that list. Please try again." };

  const r = data[0];
  refresh();
  const parts = [`${r.inserted_count} added`];
  if (r.updated_count) parts.push(`${r.updated_count} updated`);
  if (r.duplicate_count) parts.push(`${r.duplicate_count} repeated`);
  if (r.invalid_count) parts.push(`${r.invalid_count} skipped (invalid number)`);
  return { status: "saved", message: parts.join(", "), at: Date.now() };
}

export async function addRosterEntry(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const name = String(formData.get("name") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  if (!name) return { status: "error", message: "Enter the member's name." };
  if (formData.get("attest") !== "on") return { status: "error", message: rosterErrors.GRP13 };
  const result = await importRoster([{ name, phone }], true);
  if (result.status === "saved" && /skipped/.test(result.message)) return { status: "error", message: "Enter a valid 10-digit Indian mobile number." };
  return result;
}

export async function removeRosterEntry(formData: FormData) {
  const supabase = await createClient();
  await supabase.rpc("remove_roster_entry", { p_entry: String(formData.get("entryId") ?? "") });
  refresh();
}

export async function clearRoster() {
  const viewer = await getViewer();
  if (!viewer?.current || viewer.current.role !== "admin") return;
  const supabase = await createClient();
  await supabase.rpc("clear_community_roster", { p_community: viewer.current.id });
  refresh();
}
