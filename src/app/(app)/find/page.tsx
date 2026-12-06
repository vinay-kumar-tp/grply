import type { Metadata } from "next";
import { AlertTriangle, CheckCircle2, CircleDot, MessageCircle, SearchX, Sparkles, Users } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { CategoryLabel } from "@/components/domain/category-icon";
import { NoCommunity, SignedOut } from "@/components/community/no-community";
import { SampleBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { SearchBar } from "@/components/ui/search-bar";
import { LoadingList } from "@/components/ui/skeleton";
import { searchKnowledge, withBestReplies, type KnowledgeResult } from "@/lib/data/search";
import { getViewer } from "@/lib/data/viewer";
import { timeAgo } from "@/lib/format";
import { MAX_QUERY_LENGTH } from "@/lib/search/query";
import { excerpt, highlight } from "@/lib/search/rank";

export const metadata: Metadata = { title: "Find" };

const PAGE_SIZE = 10;
const EXAMPLES = ["maths tutor", "electrician", "pest control", "AC servicing", "tiffin"];

const fieldText = { title: "title", body: "description", reply: "reply" } as const;

export default function FindPage({ searchParams }: PageProps<"/find">) {
  return (
    <>
      <PageHeader title="Find" description="Search questions and answers from your community, including solved ones." />
      <Suspense fallback={<LoadingList label="Searching" />}>
        <Find searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Find({ searchParams }: { searchParams: PageProps<"/find">["searchParams"] }) {
  const viewer = await getViewer();
  if (!viewer) return <SignedOut />;
  if (!viewer.current) return <NoCommunity />;

  const params = await searchParams;
  const query = (typeof params.q === "string" ? params.q : "").slice(0, MAX_QUERY_LENGTH).trim();
  const page = Math.max(1, Math.min(5, Number(params.page) || 1));

  return (
    <div className="flex flex-col gap-6">
      <Form action="/find" role="search" className="flex flex-col gap-2">
        <SearchBar
          key={query}
          label="Search questions and answers"
          name="q"
          defaultValue={query}
          maxLength={MAX_QUERY_LENGTH}
          placeholder="e.g. maths tutor, electrician, pest control"
          enterKeyHint="search"
        />
        <p className="flex items-center gap-1.5 text-xs text-ink-subtle">
          <Users aria-hidden className="size-3.5" />
          Searching people, skills and services joins Find in Phase 3.
        </p>
      </Form>

      {query ? (
        // A new query shows the loading state rather than stale results.
        <Suspense key={`${query}:${page}`} fallback={<LoadingList label="Searching" />}>
          <Results query={query} page={page} multiCommunity={viewer.communities.length > 1} viewerId={viewer.id} />
        </Suspense>
      ) : (
        <section className="rounded-3xl border border-line bg-surface p-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Sparkles aria-hidden className="size-5 text-marigold-500" />
            Someone may have asked already
          </h2>
          <p className="mt-1 text-[15px] text-ink-muted">
            Search past requests and the answers neighbours gave. Solved ones show what worked.
          </p>
          <p className="mb-2 mt-4 text-xs font-semibold uppercase tracking-wider text-ink-subtle">Try</p>
          <ul className="flex flex-wrap gap-2">
            {EXAMPLES.map((example) => (
              <li key={example}>
                <Link
                  href={`/find?q=${encodeURIComponent(example)}`}
                  className="inline-flex h-9 items-center rounded-full border border-line-strong bg-surface px-3.5 text-sm font-medium hover:bg-sunken"
                >
                  {example}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

async function Results({
  query,
  page,
  multiCommunity,
  viewerId,
}: {
  query: string;
  page: number;
  multiCommunity: boolean;
  viewerId: string;
}) {
  let search;
  try {
    search = await searchKnowledge(query);
  } catch {
    return (
      <EmptyState icon={AlertTriangle} tone="danger" title="Search didn't work just now">
        <p>Please try again in a moment.</p>
      </EmptyState>
    );
  }

  if (search.words.length === 0) {
    return (
      <EmptyState icon={SearchX} title="Try a more specific word">
        <p>
          &ldquo;{query}&rdquo; only has very common words. Try what you need, like &ldquo;plumber&rdquo; or &ldquo;maths
          tutor&rdquo;.
        </p>
      </EmptyState>
    );
  }

  if (search.results.length === 0) {
    return (
      <EmptyState
        icon={SearchX}
        title={`Nothing yet for “${query}”`}
        action={<ButtonLink href="/ask">Ask your community</ButtonLink>}
      >
        <p>Nobody has asked about this yet. Ask, and the answer will be here for the next person.</p>
      </EmptyState>
    );
  }

  const shown = await withBestReplies(search.results.slice(0, page * PAGE_SIZE));
  const total = search.results.length;

  return (
    <section aria-label="Results" className="flex flex-col gap-3">
      <p className="text-sm text-ink-muted">
        {total} {total === 1 ? "result" : "results"}
        {total >= 50 && "+"} for <span className="font-semibold text-ink">&ldquo;{query}&rdquo;</span>
      </p>
      <ul className="flex flex-col gap-3">
        {shown.map((result) => (
          <li key={result.id}>
            <ResultCard result={result} multiCommunity={multiCommunity} viewerId={viewerId} />
          </li>
        ))}
      </ul>
      {total > shown.length && (
        <ButtonLink
          href={`/find?q=${encodeURIComponent(query)}&page=${page + 1}`}
          variant="secondary"
          scroll={false}
          className="self-center"
        >
          Show more results
        </ButtonLink>
      )}
    </section>
  );
}

function Marked({ text, words }: { text: string; words: string[] }) {
  return (
    <>
      {highlight(text, words).map((part, i) =>
        part.match ? (
          <mark key={i} className="rounded bg-marigold-100 px-0.5 text-ink">
            {part.text}
          </mark>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </>
  );
}

function ResultCard({
  result,
  multiCommunity,
  viewerId,
}: {
  result: KnowledgeResult;
  multiCommunity: boolean;
  viewerId: string;
}) {
  const reply = result.reply;
  const showReply = reply && (result.field === "reply" || reply.isSolution);
  return (
    <Link
      href={`/r/${result.id}${showReply && reply ? `#reply-${reply.id}` : ""}`}
      className="block rounded-2xl border border-line bg-surface p-4 transition-[border-color,box-shadow] hover:border-line-strong hover:shadow-soft"
    >
      <div className="flex items-center justify-between gap-2">
        <CategoryLabel slug={result.categorySlug} />
        <div className="flex items-center gap-1.5">
          {result.isSample && result.authorId !== viewerId && <SampleBadge />}
          {result.status === "solved" ? (
            <span className="inline-flex h-6 items-center gap-1 rounded-full bg-marigold-100 px-2.5 text-xs font-semibold text-marigold-800">
              <CheckCircle2 aria-hidden className="size-3.5" />
              Solved
            </span>
          ) : (
            <span className="inline-flex h-6 items-center gap-1 rounded-full bg-primary-50 px-2.5 text-xs font-semibold text-primary-700">
              <CircleDot aria-hidden className="size-3.5" />
              Open
            </span>
          )}
        </div>
      </div>

      <h3 className="mt-2 text-[17px] font-bold leading-snug">
        <Marked text={result.title} words={result.matchedWhere.filter((m) => m.field === "title").map((m) => m.word)} />
      </h3>
      {result.body && result.field !== "reply" && (
        <p className="mt-1 line-clamp-2 text-[15px] text-ink-muted">
          <Marked
            text={excerpt(result.body, result.matchedWords)}
            words={result.matchedWhere.filter((m) => m.field === "body").map((m) => m.word)}
          />
        </p>
      )}

      {showReply && reply && (
        <div className={`mt-3 rounded-xl px-3 py-2.5 text-sm ${reply.isSolution ? "bg-marigold-50" : "bg-paper"}`}>
          <p className="text-xs font-semibold text-ink-muted">
            {reply.isSolution ? "What worked" : "Matching reply"}
            {reply.author && ` · ${reply.author}`}
          </p>
          <p className="mt-0.5 text-ink">
            <Marked text={excerpt(reply.body, result.matchedWords, 180)} words={reply.matched ? result.matchedWords : []} />
          </p>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-subtle">
        <span>
          Matched {result.matchedWhere.map((m) => `${m.word} (${fieldText[m.field]})`).join(", ")}
        </span>
        <span className="inline-flex items-center gap-3">
          {multiCommunity && <span>{result.communityName}</span>}
          <span>{timeAgo(result.createdAt)}</span>
          <span className="inline-flex items-center gap-1">
            <MessageCircle aria-hidden className="size-3.5" />
            {result.replyCount}
          </span>
        </span>
      </div>
    </Link>
  );
}
