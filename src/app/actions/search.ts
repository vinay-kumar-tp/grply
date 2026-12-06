"use server";

import { categories } from "@/components/domain/category-icon";
import { getRequest } from "@/lib/data/requests";
import { searchKnowledge, withBestReplies } from "@/lib/data/search";
import { getViewer } from "@/lib/data/viewer";
import { timeAgo } from "@/lib/format";
import { MIN_WORDS_FOR_SUGGESTIONS, tokenize } from "@/lib/search/query";
import { excerpt } from "@/lib/search/rank";
import { createClient } from "@/lib/supabase/server";

export type Suggestion = {
  id: string;
  title: string;
  status: "open" | "solved";
  label: "very-similar" | "related";
  replyCount: number;
  matchedWords: string[];
  reply: { id: string; firstLine: string; author: string | null; isSolution: boolean } | null;
};

export type SuggestionResult = { ok: true; suggestions: Suggestion[] } | { ok: false };

/**
 * Up to three earlier requests in the same community that look like what's
 * being asked. Only "very similar" and "related" matches; weak ones are left
 * out so nobody is nudged away from asking without good reason.
 */
export async function suggestSimilar(input: {
  title: string;
  body: string;
  communityId: string;
  excludeId?: string;
}): Promise<SuggestionResult> {
  const viewer = await getViewer();
  if (!viewer || !viewer.communities.some((c) => c.id === input.communityId)) return { ok: true, suggestions: [] };

  // The title says what's needed; details fill in if the title is short.
  const titleWords = tokenize(input.title);
  const query = titleWords.length >= MIN_WORDS_FOR_SUGGESTIONS ? input.title : `${input.title} ${input.body}`;
  if (tokenize(query).length < MIN_WORDS_FOR_SUGGESTIONS) return { ok: true, suggestions: [] };

  try {
    const { results } = await searchKnowledge(query, { communityId: input.communityId, excludeId: input.excludeId });
    const top = await withBestReplies(results.filter((r) => r.label !== null).slice(0, 3));
    return {
      ok: true,
      suggestions: top.map((r) => ({
        id: r.id,
        title: r.title,
        status: r.status,
        label: r.label!,
        replyCount: r.replyCount,
        matchedWords: r.matchedWords,
        reply: r.reply
          ? {
              id: r.reply.id,
              firstLine: excerpt(r.reply.body.split("\n")[0], r.matchedWords, 140),
              author: r.reply.author,
              isSolution: r.reply.isSolution,
            }
          : null,
      })),
    };
  } catch (error) {
    console.error("[search] suggestions failed:", error instanceof Error ? error.message : error);
    return { ok: false };
  }
}

export type SuggestionDetail = {
  id: string;
  title: string;
  body: string | null;
  status: "open" | "solved";
  category: string;
  author: string | null;
  askedAgo: string;
  isSample: boolean;
  replies: { id: string; kind: string; body: string; author: string | null; isSolution: boolean; helpful: number; simulated: boolean; outside: string | null }[];
};

/** The earlier request, for reading in a sheet without leaving the Ask form. */
export async function openSuggestion(id: string): Promise<SuggestionDetail | null> {
  const viewer = await getViewer();
  if (!viewer) return null;
  const request = await getRequest(id);
  if (!request) return null;

  const replies = [...request.replies].sort(
    (a, b) =>
      Number(b.id === request.solvedReplyId) - Number(a.id === request.solvedReplyId) ||
      b.helpful.count - a.helpful.count ||
      a.createdAt.localeCompare(b.createdAt),
  );

  return {
    id: request.id,
    title: request.title,
    body: request.body,
    status: request.status,
    category: categories[request.categorySlug].label,
    author: request.author?.name ?? null,
    askedAgo: timeAgo(request.createdAt),
    isSample: request.isSample,
    replies: replies.slice(0, 4).map((r) => ({
      id: r.id,
      kind: r.kind,
      body: r.body,
      author: r.author?.name ?? null,
      isSolution: r.id === request.solvedReplyId,
      helpful: r.helpful.count,
      simulated: r.isSimulated,
      outside: r.outside ? [r.outside.name, r.outside.trade, r.outside.area].filter(Boolean).join(" · ") : null,
    })),
  };
}

/** Record what someone did with a suggestion (demo vs real is set by the database). */
export async function recordSuggestionChoice(input: {
  requestId: string;
  communityId: string;
  choice: "solved" | "continued";
}): Promise<void> {
  const viewer = await getViewer();
  if (!viewer || !viewer.communities.some((c) => c.id === input.communityId)) return;
  const supabase = await createClient();
  const { error } = await supabase.from("events").insert({
    name: input.choice === "solved" ? "suggestion.solved" : "suggestion.continued",
    community_id: input.communityId,
    entity_id: input.requestId,
  });
  if (error) console.error("[events] suggestion choice:", error.message);
}
