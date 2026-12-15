import "server-only";
import { isCategorySlug, type CategorySlug } from "@/lib/categories";
import { queryToGroups } from "@/lib/search/query";
import { rankResults, type MatchField, type SimilarityLabel } from "@/lib/search/rank";
import { createClient } from "@/lib/supabase/server";

export type KnowledgeResult = {
  id: string;
  authorId: string | null;
  title: string;
  body: string | null;
  categorySlug: CategorySlug;
  status: "open" | "solved";
  createdAt: string;
  communityId: string;
  communityName: string;
  isSample: boolean;
  replyCount: number;
  field: MatchField;
  matchedWords: string[];
  matchedWhere: { word: string; field: MatchField }[];
  label: SimilarityLabel | null;
  /** The best reply: the one that matched, or else the chosen solution / first reply. */
  reply: { id: string; body: string; author: string | null; isSolution: boolean; matched: boolean } | null;
};

export type KnowledgeSearch = { words: string[]; results: KnowledgeResult[] };

/**
 * Search requests and replies the viewer may see. The database function runs
 * with the viewer's own permissions, so nothing private can leak into
 * results, snippets or ordering.
 */
export async function searchKnowledge(
  query: string,
  { communityId = null, excludeId = null }: { communityId?: string | null; excludeId?: string | null } = {},
): Promise<KnowledgeSearch> {
  const { words, groups } = queryToGroups(query);
  if (groups.length === 0) return { words, results: [] };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("search_knowledge", {
    p_groups: groups,
    p_community: communityId ?? undefined,
    p_exclude: excludeId ?? undefined,
    p_limit: 50,
  });
  if (error) throw new Error(`Search failed: ${error.message}`);

  const ranked = rankResults(data ?? [], groups);
  return {
    words,
    results: ranked.map((r) => ({
      id: r.request_id,
      authorId: r.author_id,
      title: r.title,
      body: r.body,
      categorySlug: isCategorySlug(r.category_slug) ? r.category_slug : "other",
      status: r.status,
      createdAt: r.created_at,
      communityId: r.community_id,
      communityName: r.community_name,
      isSample: r.is_sample,
      replyCount: r.reply_count,
      field: r.field,
      matchedWords: r.matchedWords,
      matchedWhere: r.matchedWhere,
      label: r.label,
      reply: r.reply_id
        ? { id: r.reply_id, body: r.reply_body ?? "", author: r.reply_author, isSolution: r.reply_is_solution, matched: true }
        : null,
    })),
  };
}

/**
 * For results without a matching reply, show the most useful one anyway: the
 * chosen solution, else the earliest. Still limited to what the viewer can see.
 */
export async function withBestReplies(results: KnowledgeResult[]): Promise<KnowledgeResult[]> {
  const missing = results.filter((r) => !r.reply && r.replyCount > 0).map((r) => r.id);
  if (missing.length === 0) return results;

  const supabase = await createClient();
  const [{ data: requests }, { data: replies }] = await Promise.all([
    supabase.from("requests").select("id, solved_reply_id").in("id", missing),
    supabase
      .from("replies")
      .select("id, request_id, body, author:profiles!replies_author_id_fkey(display_name)")
      .eq("is_hidden", false)
      .in("request_id", missing)
      .order("created_at"),
  ]);

  const solutionOf = new Map((requests ?? []).map((r) => [r.id, r.solved_reply_id]));
  return results.map((result) => {
    if (result.reply || !missing.includes(result.id)) return result;
    const options = (replies ?? []).filter((a) => a.request_id === result.id);
    const best = options.find((a) => a.id === solutionOf.get(result.id)) ?? options[0];
    return best
      ? {
          ...result,
          reply: {
            id: best.id,
            body: best.body,
            author: best.author?.display_name ?? null,
            isSolution: best.id === solutionOf.get(result.id),
            matched: false,
          },
        }
      : result;
  });
}
