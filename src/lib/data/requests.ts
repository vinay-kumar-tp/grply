import "server-only";
import { categories, type CategorySlug } from "@/components/domain/category-icon";
import { createClient } from "@/lib/supabase/server";
import type { ViewerCommunity } from "./viewer";

export type RequestStatus = "open" | "solved";

export type FeedItem = {
  id: string;
  title: string;
  body: string | null;
  categorySlug: CategorySlug;
  status: RequestStatus;
  createdAt: string;
  edited: boolean;
  author: { id: string; name: string; avatarUrl: string | null } | null;
  replyCount: number;
  /** Members who replied (for "needs you can help with"). */
  replierIds: string[];
  helpfulCount: number;
  /** Name of whoever wrote the reply the asker marked as the solution. */
  solvedBy: string | null;
};

const asCategory = (slug: string): CategorySlug => (slug in categories ? (slug as CategorySlug) : "other");

/**
 * Requests in one community, newest first. Row-level security decides what
 * appears (members only; never other guests' posts).
 */
export async function getFeed(
  community: ViewerCommunity,
  { status, category, limit = 30 }: { status?: RequestStatus; category?: CategorySlug; limit?: number } = {},
): Promise<FeedItem[]> {
  const supabase = await createClient();
  let query = supabase
    .from("requests")
    .select(
      `id, title, body, category_slug, status, created_at, edited_at, solved_reply_id,
       author:profiles!requests_author_id_fkey(id, display_name, avatar_url),
       replies:replies!replies_request_id_fkey(id, author_id, author:profiles!replies_author_id_fkey(display_name), helpful_votes(count))`,
    )
    .eq("community_id", community.id)
    // Hidden by a community admin: out of the feed for everyone, author and admins included.
    .eq("is_hidden", false)
    .eq("replies.is_hidden", false)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (status) query = query.eq("status", status);
  if (category) query = query.eq("category_slug", category);

  const { data } = await query;
  return (data ?? []).map((row) => {
    const replies = row.replies ?? [];
    const solving = replies.find((r) => r.id === row.solved_reply_id);
    return {
      id: row.id,
      title: row.title,
      body: row.body,
      categorySlug: asCategory(row.category_slug),
      status: row.status,
      createdAt: row.created_at,
      edited: row.edited_at !== null,
      author: row.author ? { id: row.author.id, name: row.author.display_name, avatarUrl: row.author.avatar_url } : null,
      replyCount: replies.length,
      replierIds: replies.map((r) => r.author_id).filter((id): id is string => Boolean(id)),
      helpfulCount: replies.reduce((sum, r) => sum + (r.helpful_votes?.[0]?.count ?? 0), 0),
      solvedBy: solving?.author?.display_name ?? null,
    };
  });
}

/** Categories that actually have requests in this community, for the filter row. */
export async function getFeedCategories(community: ViewerCommunity): Promise<CategorySlug[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("requests").select("category_slug").eq("community_id", community.id).eq("is_hidden", false);
  const counts = new Map<CategorySlug, number>();
  for (const row of data ?? []) {
    const slug = asCategory(row.category_slug);
    counts.set(slug, (counts.get(slug) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([slug]) => slug);
}

export type ReplyKind = "answer" | "recommend" | "offer";

export type RequestReply = {
  id: string;
  kind: ReplyKind;
  body: string;
  createdAt: string;
  editedAt: string | null;
  isSimulated: boolean;
  isHidden: boolean;
  author: { id: string; name: string; avatarUrl: string | null; headline: string | null } | null;
  recommendedMember: { id: string; name: string; headline: string | null } | null;
  outside: { name: string; trade: string | null; area: string | null } | null;
  offering: { label: string } | null;
  helpful: { count: number; names: string[]; voterIds: string[]; simulated: boolean };
};

export type RequestDetail = {
  id: string;
  communityId: string;
  communityName: string;
  isSample: boolean;
  title: string;
  body: string | null;
  categorySlug: CategorySlug;
  status: RequestStatus;
  createdAt: string;
  editedAt: string | null;
  solvedReplyId: string | null;
  isHidden: boolean;
  author: { id: string; name: string; avatarUrl: string | null; headline: string | null } | null;
  replies: RequestReply[];
};

/** A request and its replies, if the viewer may see it; otherwise null. */
export async function getRequest(id: string): Promise<RequestDetail | null> {
  const supabase = await createClient();
  const [{ data: request }, { data: replies }] = await Promise.all([
    supabase
      .from("requests")
      .select(
        `id, community_id, title, body, category_slug, status, created_at, edited_at, solved_reply_id, is_hidden,
         author:profiles!requests_author_id_fkey(id, display_name, avatar_url, headline),
         community:communities(name, is_sample)`,
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("replies")
      .select(
        `id, kind, body, ext_name, ext_trade, ext_area, created_at, edited_at, is_simulated, is_hidden,
         author:profiles!replies_author_id_fkey(id, display_name, avatar_url, headline),
         recommended:profiles!replies_recommended_user_id_fkey(id, display_name, headline),
         offering:offerings(label),
         helpful_votes(user_id, is_simulated, voter:profiles(display_name))`,
      )
      .eq("request_id", id)
      .order("created_at")
      // Stable "who found this helpful" names: earliest voters first.
      .order("created_at", { referencedTable: "helpful_votes" })
      .order("user_id", { referencedTable: "helpful_votes" }),
  ]);

  if (!request) return null;

  return {
    id: request.id,
    communityId: request.community_id,
    communityName: request.community?.name ?? "",
    isSample: request.community?.is_sample ?? false,
    title: request.title,
    body: request.body,
    categorySlug: asCategory(request.category_slug),
    status: request.status,
    createdAt: request.created_at,
    editedAt: request.edited_at,
    solvedReplyId: request.solved_reply_id,
    // Only its author and the community's admins can load a hidden request at all.
    isHidden: request.is_hidden,
    author: request.author
      ? {
          id: request.author.id,
          name: request.author.display_name,
          avatarUrl: request.author.avatar_url,
          headline: request.author.headline,
        }
      : null,
    replies: (replies ?? []).map((r) => ({
      id: r.id,
      kind: r.kind,
      body: r.body,
      createdAt: r.created_at,
      editedAt: r.edited_at,
      isSimulated: r.is_simulated,
      // Only its author can load a hidden reply.
      isHidden: r.is_hidden,
      author: r.author
        ? { id: r.author.id, name: r.author.display_name, avatarUrl: r.author.avatar_url, headline: r.author.headline }
        : null,
      recommendedMember: r.recommended
        ? { id: r.recommended.id, name: r.recommended.display_name, headline: r.recommended.headline }
        : null,
      outside: r.ext_name ? { name: r.ext_name, trade: r.ext_trade, area: r.ext_area } : null,
      offering: r.offering ? { label: r.offering.label } : null,
      helpful: {
        count: r.helpful_votes?.length ?? 0,
        names: (r.helpful_votes ?? []).map((v) => v.voter?.display_name).filter((n): n is string => Boolean(n)),
        voterIds: (r.helpful_votes ?? []).map((v) => v.user_id),
        simulated: (r.helpful_votes ?? []).some((v) => v.is_simulated),
      },
    })),
  };
}

/** What a shared link may reveal to someone who can't see the request. */
export async function previewRequest(id: string) {
  const supabase = await createClient();
  const { data } = await supabase.rpc("preview_request", { p_request: id });
  const row = data?.[0];
  return row ? { communityName: row.community_name, categorySlug: asCategory(row.category_slug), isSample: row.is_sample } : null;
}

/**
 * Distinct neighbours whose request was solved by this person's reply.
 * Simulated demo replies never count. Runs with the viewer's permissions.
 */
export async function getHelpedCount(userId: string): Promise<number> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("helped_neighbours", { p_user: userId });
  if (error) return 0;
  return data ?? 0;
}
