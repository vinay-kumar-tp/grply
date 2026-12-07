import "server-only";
import type { OfferingKind } from "@/components/ui/chip";
import { queryToGroups } from "@/lib/search/query";
import { createClient } from "@/lib/supabase/server";
import type { Viewer } from "./viewer";

/** Someone in another community, as much as they agreed to show. */
export type ExternalPerson = {
  id: string;
  /** First name and last initial. */
  name: string;
  avatarUrl: string | null;
  /** Only when that community lets its name be shown. */
  communityName: string | null;
  offering: { id: string; kind: OfferingKind; label: string } | null;
  otherOfferings: string[];
  /** e.g. ["what they offer"], ["their first name"] */
  reasons: string[];
  /** Words matched in the offering, for highlighting. */
  offeringWords: string[];
};

export type ExternalSearch = { words: string[]; results: ExternalPerson[] };

/** Where the viewer stands for searching and asking across communities. */
export function externalAccess(viewer: Viewer) {
  const participating = viewer.communities.filter((c) => c.discoveryPolicy === "opted_in");
  return {
    /** The viewer's own community takes part (reciprocity), so they may search others. */
    canSearch: participating.length > 0,
    /** They also said yes themselves and show in people search, so they may ask to connect. */
    canAsk: viewer.profile.discoverable && participating.some((c) => c.discoverable),
  };
}

/**
 * People in other communities that take part, who said yes themselves, found
 * by what they show other communities (or first name). The database decides
 * everything: both permissions, reciprocity, blocks, sample/real separation.
 */
export async function searchExternal(query: string): Promise<ExternalSearch> {
  const { words, groups } = queryToGroups(query);
  if (groups.length === 0) return { words, results: [] };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("search_people_external", { p_groups: groups, p_limit: 30 });
  if (error) throw new Error(`Search across communities failed: ${error.message}`);

  return {
    words,
    results: (data ?? []).map((r) => ({
      id: r.user_id,
      name: r.display_name,
      avatarUrl: r.avatar_url,
      communityName: r.community_name,
      offering: r.offering_id && r.offering_kind && r.offering_label ? { id: r.offering_id, kind: r.offering_kind, label: r.offering_label } : null,
      otherOfferings: r.other_offerings ?? [],
      reasons: [
        ...(r.name_terms?.length ? ["their first name"] : []),
        ...(r.offering_terms?.length ? ["what they offer"] : []),
      ],
      offeringWords: r.offering_terms ?? [],
    })),
  };
}
