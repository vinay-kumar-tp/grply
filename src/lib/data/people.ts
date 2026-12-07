import "server-only";
import type { CategorySlug } from "@/components/domain/category-icon";
import type { OfferingKind } from "@/components/ui/chip";
import type { Visibility } from "@/lib/people/offerings";
import { createClient } from "@/lib/supabase/server";
import type { Viewer, ViewerCommunity } from "./viewer";

export type PersonOffering = {
  id: string;
  kind: OfferingKind;
  label: string;
  categorySlug: CategorySlug | null;
  note: string | null;
  serviceArea: string | null;
  visibility: Visibility;
};

export type Person = {
  id: string;
  name: string;
  avatarUrl: string | null;
  headline: string | null;
  locality: string | null;
  bio: string | null;
  role: "admin" | "member" | null;
  isSample: boolean;
  offerings: PersonOffering[];
};

const OFFERING_FIELDS = "id, user_id, kind, label, category_slug, note, service_area, visibility";

type OfferingRow = {
  id: string;
  user_id: string;
  kind: OfferingKind;
  label: string;
  category_slug: string | null;
  note: string | null;
  service_area: string | null;
  visibility: Visibility;
};

function toOffering(row: OfferingRow): PersonOffering {
  return {
    id: row.id,
    kind: row.kind,
    label: row.label,
    categorySlug: (row.category_slug as CategorySlug | null) ?? null,
    note: row.note,
    serviceArea: row.service_area,
    visibility: row.visibility,
  };
}

/** Members of a community the viewer belongs to. Row-level security decides who appears. */
export async function getCommunityMembers(community: ViewerCommunity, viewer: Viewer): Promise<Person[]> {
  const supabase = await createClient();

  const { data: memberships } = await supabase
    .from("memberships")
    .select("user_id, role, joined_at, profiles(id, display_name, avatar_url, headline, locality, bio, discoverable)")
    .eq("community_id", community.id)
    .order("joined_at");

  // Members who turned off "Show me in people search" are left out of
  // directories and suggestions (you always see yourself).
  const people = (memberships ?? []).flatMap((m) =>
    m.profiles && (m.profiles.discoverable || m.profiles.id === viewer.id) ? [{ ...m.profiles, role: m.role }] : [],
  );
  if (people.length === 0) return [];

  const { data: offerings } = await supabase
    .from("offerings")
    .select(OFFERING_FIELDS)
    .in("user_id", people.map((p) => p.id))
    .eq("is_active", true)
    .order("created_at");

  const byUser = new Map<string, PersonOffering[]>();
  for (const row of (offerings ?? []) as OfferingRow[]) {
    const list = byUser.get(row.user_id) ?? [];
    list.push(toOffering(row));
    byUser.set(row.user_id, list);
  }

  return people.map((p) => ({
    id: p.id,
    name: p.display_name,
    avatarUrl: p.avatar_url,
    headline: p.headline,
    locality: p.locality,
    bio: p.bio,
    role: p.role,
    // Everyone in a sample community except the viewer is a sample person.
    isSample: community.isSample && p.id !== viewer.id,
    offerings: byUser.get(p.id) ?? [],
  }));
}

/** How many members the viewer can see in a community (other guests are never counted). */
export async function countMembers(communityId: string) {
  const supabase = await createClient();
  const { count } = await supabase
    .from("memberships")
    .select("user_id", { count: "exact", head: true })
    .eq("community_id", communityId);
  return count ?? 0;
}

/** One person's profile, if the viewer is allowed to see it, plus the communities they share. */
export async function getPerson(id: string, viewer: Viewer) {
  const supabase = await createClient();

  const [{ data: profile }, { data: offerings }, { data: memberships }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, display_name, avatar_url, headline, locality, bio, discoverable")
      .eq("id", id)
      .maybeSingle(),
    supabase.from("offerings").select(OFFERING_FIELDS).eq("user_id", id).eq("is_active", true).order("created_at"),
    // Only memberships in the viewer's own communities are visible, so these are the shared ones.
    supabase.from("memberships").select("community_id, role").eq("user_id", id),
  ]);

  if (!profile) return null;

  const shared = viewer.communities.filter((c) => (memberships ?? []).some((m) => m.community_id === c.id));
  const role = (memberships ?? []).find((m) => m.community_id === viewer.current?.id)?.role ?? null;

  const person: Person = {
    id: profile.id,
    name: profile.display_name,
    avatarUrl: profile.avatar_url,
    headline: profile.headline,
    locality: profile.locality,
    bio: profile.bio,
    role,
    isSample: profile.id !== viewer.id && shared.some((c) => c.isSample),
    offerings: ((offerings ?? []) as OfferingRow[]).map(toOffering),
  };

  // Whether they can be found in people search, and so asked to connect.
  return { person, sharedCommunities: shared, discoverable: profile.discoverable };
}

/** Which of these people can be found in people search (and so asked to connect). RLS applies. */
export async function getDiscoverableIds(ids: string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("id, discoverable").in("id", ids);
  return new Set((data ?? []).filter((p) => p.discoverable).map((p) => p.id));
}

/** The viewer's own offerings and private contact, for the editor. */
export async function getOwnProfileDetails(viewer: Viewer) {
  const supabase = await createClient();
  const [{ data: offerings }, { data: contact }] = await Promise.all([
    supabase.from("offerings").select(OFFERING_FIELDS).eq("user_id", viewer.id).order("created_at"),
    supabase.from("profile_contacts").select("method, value, share_with_connections").eq("user_id", viewer.id).maybeSingle(),
  ]);
  return {
    offerings: ((offerings ?? []) as OfferingRow[]).map(toOffering),
    contact: contact
      ? { method: contact.method, value: contact.value, shareWithConnections: contact.share_with_connections }
      : null,
  };
}
