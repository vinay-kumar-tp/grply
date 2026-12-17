import "server-only";
import type { OfferingKind } from "@/components/ui/chip";
import { queryToGroups } from "@/lib/search/query";
import { rankPeople, type PeopleField } from "@/lib/search/people-rank";
import { createClient } from "@/lib/supabase/server";

export type PersonResult = {
  id: string;
  name: string;
  avatarUrl: string | null;
  headline: string | null;
  locality: string | null;
  communityIds: string[];
  isSample: boolean;
  field: PeopleField;
  matchedWords: string[];
  /** Search words found in the headline, for highlighting. */
  headlineWords: string[];
  /** Where the words were found, e.g. ["their name", "what they offer"]. */
  reasons: string[];
  offering: { id: string | null; kind: OfferingKind; label: string; note: string | null } | null;
};

export type PeopleSearch = { words: string[]; results: PersonResult[] };

/**
 * Fellow members of the viewer's own communities who match the query by
 * name, what they do, or what they offer. Runs with the viewer's own
 * permissions; never returns contact details; never crosses into other
 * communities.
 */
export async function searchPeople(
  query: string,
  { communityId }: { communityId: string },
): Promise<PeopleSearch> {
  const { words, groups } = queryToGroups(query);
  if (groups.length === 0) return { words, results: [] };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("search_people", {
    p_groups: groups,
    p_community: communityId,
    p_limit: 50,
  });
  if (error) throw new Error(`People search failed: ${error.message}`);

  return {
    words,
    results: rankPeople(data ?? [], groups).map((p) => ({
      id: p.user_id,
      name: p.display_name,
      avatarUrl: p.avatar_url,
      headline: p.headline,
      locality: p.locality,
      communityIds: p.community_ids ?? [],
      isSample: p.is_sample,
      field: p.field,
      matchedWords: p.matchedWords,
      headlineWords: p.headline_terms ?? [],
      reasons: p.reasons,
      offering:
        p.offering_kind && p.offering_kind !== "interest" && p.offering_label
          ? { id: p.offering_id, kind: p.offering_kind, label: p.offering_label, note: p.offering_note }
          : null,
    })),
  };
}
