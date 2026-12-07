import type { Metadata } from "next";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CircleDot,
  Globe2,
  MessageCircle,
  SearchX,
  ShieldCheck,
  Sparkles,
  UserSearch,
} from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { CategoryLabel } from "@/components/domain/category-icon";
import { Marked } from "@/components/domain/marked";
import { NoCommunity, SignedOut } from "@/components/community/no-community";
import { ExternalPersonCard } from "@/components/people/external-person-card";
import { PersonResultCard } from "@/components/people/person-result-card";
import { SampleBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterLink, FilterRow } from "@/components/ui/filter-link";
import { PageHeader } from "@/components/ui/page-header";
import { SearchBar } from "@/components/ui/search-bar";
import { LoadingList } from "@/components/ui/skeleton";
import { getConnectionStates } from "@/lib/data/connections";
import { externalAccess, searchExternal } from "@/lib/data/external-search";
import { searchPeople, type PersonResult } from "@/lib/data/people-search";
import { searchKnowledge, withBestReplies, type KnowledgeResult } from "@/lib/data/search";
import { getViewer, type Viewer } from "@/lib/data/viewer";
import { timeAgo } from "@/lib/format";
import { MAX_QUERY_LENGTH, queryToGroups } from "@/lib/search/query";
import { excerpt } from "@/lib/search/rank";

export const metadata: Metadata = { title: "Find" };

const PAGE_SIZE = 10;
const PREVIEW_PEOPLE = 3;
const PREVIEW_ANSWERS = 5;
const EXAMPLES = ["maths tutor", "electrician", "eggless cake", "income tax", "yoga", "pest control"];

const fieldText = { title: "title", body: "description", reply: "reply" } as const;

type Tab = "all" | "people" | "questions" | "beyond";
const TABS: { id: Tab; label: string }[] = [
  { id: "all", label: "All" },
  { id: "people", label: "People" },
  { id: "questions", label: "Questions & answers" },
  { id: "beyond", label: "Across communities" },
];

function findHref(query: string, tab: Tab, page = 1) {
  const params = new URLSearchParams({ q: query });
  if (tab !== "all") params.set("type", tab);
  if (page > 1) params.set("page", String(page));
  return `/find?${params}`;
}

export default function FindPage({ searchParams }: PageProps<"/find">) {
  return (
    <>
      <PageHeader title="Find" description="Find neighbours who can help, and answers your community has already shared." />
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
  const tab: Tab =
    params.type === "people" || params.type === "questions" || params.type === "beyond" ? params.type : "all";
  const page = Math.max(1, Math.min(5, Number(params.page) || 1));
  const hasWords = query ? queryToGroups(query).words.length > 0 : false;

  return (
    <div className="flex flex-col gap-5">
      <Form action="/find" role="search" className="flex flex-col gap-2">
        <SearchBar
          key={query}
          label="Search people, services and answers"
          name="q"
          defaultValue={query}
          maxLength={MAX_QUERY_LENGTH}
          placeholder="e.g. maths tutor, electrician, eggless cake"
          enterKeyHint="search"
        />
        {tab !== "all" && <input type="hidden" name="type" value={tab} />}
        <p className="flex items-center gap-1.5 text-xs text-ink-subtle">
          <ShieldCheck aria-hidden className="size-3.5 shrink-0" />
          {tab === "beyond"
            ? "Only people whose community and who themselves said yes show up. Contact details are never shown here."
            : "Only members of your communities show up. Contact details are never shown here."}
        </p>
      </Form>

      {!query ? (
        <Start />
      ) : !hasWords ? (
        <EmptyState icon={SearchX} title="Try a more specific word">
          <p>
            &ldquo;{query}&rdquo; only has very common words. Try what you need, like &ldquo;plumber&rdquo; or &ldquo;maths
            tutor&rdquo;.
          </p>
        </EmptyState>
      ) : (
        <>
          <FilterRow label="Result type" wrap>
            {TABS.map((t) => (
              <li key={t.id}>
                <FilterLink href={findHref(query, t.id)} active={tab === t.id}>
                  {t.label}
                </FilterLink>
              </li>
            ))}
          </FilterRow>

          {/* A new query or tab shows the loading state rather than stale results. */}
          {tab === "all" ? (
            <div className="flex flex-col gap-8">
              <Suspense key={`people:${query}`} fallback={<LoadingList label="Finding neighbours" />}>
                <PeopleResults query={query} viewer={viewer} preview />
              </Suspense>
              <Suspense key={`answers:${query}`} fallback={<LoadingList label="Searching answers" />}>
                <KnowledgeResults query={query} viewerId={viewer.id} multiCommunity={viewer.communities.length > 1} preview />
              </Suspense>
              <Link
                href={findHref(query, "beyond")}
                className="inline-flex items-center gap-1.5 self-start text-sm font-semibold text-primary-700 hover:underline"
              >
                <Globe2 aria-hidden className="size-4" />
                Look for &ldquo;{query}&rdquo; in other communities
              </Link>
            </div>
          ) : tab === "beyond" ? (
            <Suspense key={`beyond:${query}`} fallback={<LoadingList label="Searching other communities" />}>
              <ExternalResults query={query} viewer={viewer} />
            </Suspense>
          ) : tab === "people" ? (
            <Suspense key={`people:${query}:${page}`} fallback={<LoadingList label="Finding neighbours" />}>
              <PeopleResults query={query} viewer={viewer} page={page} />
            </Suspense>
          ) : (
            <Suspense key={`answers:${query}:${page}`} fallback={<LoadingList label="Searching answers" />}>
              <KnowledgeResults
                query={query}
                viewerId={viewer.id}
                multiCommunity={viewer.communities.length > 1}
                page={page}
              />
            </Suspense>
          )}
        </>
      )}
    </div>
  );
}

/**
 * People in other communities that take part, who said yes themselves. Only
 * what they agreed to show; the database enforces both permissions,
 * reciprocity, blocks and the sample/real split.
 */
async function ExternalResults({ query, viewer }: { query: string; viewer: Viewer }) {
  const access = externalAccess(viewer);
  const community = viewer.current?.name ?? "your community";

  if (!access.canSearch) {
    return (
      <EmptyState icon={Globe2} title={`${community} doesn't take part yet`}>
        <p>
          Searching other communities works when your own community takes part too. A community admin can turn it on in
          Community &rsaquo; About. Members still choose for themselves whether others can find them.
        </p>
      </EmptyState>
    );
  }

  let search;
  try {
    search = await searchExternal(query);
  } catch {
    return (
      <EmptyState icon={AlertTriangle} tone="danger" title="Search didn't work just now">
        <p>Please try again in a moment.</p>
      </EmptyState>
    );
  }

  if (search.results.length === 0) {
    return (
      <EmptyState
        icon={SearchX}
        title={`Nobody elsewhere for “${query}” yet`}
        action={<ButtonLink href="/ask">Ask your community</ButtonLink>}
      >
        <p>Only people who chose to be found by other communities appear here, so it may take time to fill up.</p>
      </EmptyState>
    );
  }

  const connections = await getConnectionStates(
    viewer,
    search.results.map((p) => p.id),
  );
  const total = search.results.length;

  return (
    <section aria-label="Across communities" className="flex flex-col gap-3">
      <p className="text-sm text-ink-muted">
        {total} {total === 1 ? "person" : "people"} in other communities for{" "}
        <span className="font-semibold text-ink">&ldquo;{query}&rdquo;</span>. You see what they chose to show other
        communities. If they accept your request, contact details follow only if they choose to share them.
      </p>
      {!access.canAsk && (
        <p className="rounded-2xl bg-paper px-4 py-3 text-sm text-ink-muted">
          To ask someone here to connect, you also need to let other communities find you.{" "}
          <Link href="/me/edit" className="font-semibold text-primary-700 hover:underline">
            Privacy settings
          </Link>
        </p>
      )}
      <ul className="flex flex-col gap-3">
        {search.results.map((person) => (
          <li key={person.id}>
            <ExternalPersonCard
              person={person}
              connection={connections.get(person.id) ?? { kind: "none" }}
              canAsk={access.canAsk}
              isSample={viewer.isGuest}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Start() {
  return (
    <section className="rounded-3xl border border-line bg-surface p-5 sm:p-6">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <Sparkles aria-hidden className="size-5 text-marigold-500" />
        Someone nearby may already know
      </h2>
      <p className="mt-1 text-[15px] text-ink-muted">
        Search for a service, a skill or a name. You&rsquo;ll see neighbours who offer it, and past questions with the
        answers that worked.
      </p>
      <p className="mb-2 mt-4 text-xs font-semibold uppercase tracking-wider text-ink-subtle">Try</p>
      <ul className="flex flex-wrap gap-2">
        {EXAMPLES.map((example) => (
          <li key={example}>
            <Link
              href={findHref(example, "all")}
              className="inline-flex h-9 items-center rounded-full border border-line-strong bg-surface px-3.5 text-sm font-medium hover:bg-sunken"
            >
              {example}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function SectionHeading({ title, count, href }: { title: string; count: string; href?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 className="text-lg font-bold">
        {title} <span className="text-sm font-medium text-ink-subtle">{count}</span>
      </h2>
      {href && (
        <Link href={href} className="inline-flex items-center gap-1 text-sm font-semibold text-primary-700 hover:underline">
          See all
          <ArrowRight aria-hidden className="size-4" />
        </Link>
      )}
    </div>
  );
}

function countLabel(total: number, noun: [string, string]) {
  return `${total}${total >= 50 ? "+" : ""} ${total === 1 ? noun[0] : noun[1]}`;
}

/** Inline note for an empty section inside "All", so one empty half doesn't dominate. */
function QuietNote({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl bg-sunken px-4 py-3 text-[15px] text-ink-muted">{children}</p>;
}

function communityLabel(person: PersonResult, viewer: Viewer) {
  if (viewer.communities.length < 2) return undefined;
  const names = viewer.communities.filter((c) => person.communityIds.includes(c.id)).map((c) => c.name);
  if (names.length === 0) return undefined;
  return names.length === 1 ? names[0] : `${names[0]} +${names.length - 1}`;
}

async function PeopleResults({
  query,
  viewer,
  page = 1,
  preview = false,
}: {
  query: string;
  viewer: Viewer;
  page?: number;
  preview?: boolean;
}) {
  let search;
  try {
    search = await searchPeople(query);
  } catch {
    return preview ? (
      <section aria-label="People" className="flex flex-col gap-3">
        <SectionHeading title="People" count="" />
        <QuietNote>People search didn&rsquo;t work just now. Please try again in a moment.</QuietNote>
      </section>
    ) : (
      <EmptyState icon={AlertTriangle} tone="danger" title="People search didn't work just now">
        <p>Please try again in a moment.</p>
      </EmptyState>
    );
  }

  const results = search.results.map((p) => (p.id === viewer.id ? { ...p, isSample: false } : p));
  const total = results.length;

  if (total === 0) {
    return preview ? (
      <section aria-label="People" className="flex flex-col gap-3">
        <SectionHeading title="People" count="" />
        <QuietNote>No neighbour lists &ldquo;{query}&rdquo; on their profile yet.</QuietNote>
      </section>
    ) : (
      <EmptyState
        icon={UserSearch}
        title={`No neighbours found for “${query}”`}
        action={<ButtonLink href="/ask">Ask your community</ButtonLink>}
      >
        <p>
          Nobody lists this on their profile yet. Ask, and neighbours who know someone can reply. Some people choose not to
          appear in search.
        </p>
      </EmptyState>
    );
  }

  const shown = results.slice(0, preview ? PREVIEW_PEOPLE : page * PAGE_SIZE);
  const connections = await getConnectionStates(
    viewer,
    shown.map((p) => p.id),
  );

  return (
    <section aria-label="People" className="flex flex-col gap-3">
      {preview ? (
        <SectionHeading
          title="People"
          count={countLabel(total, ["neighbour", "neighbours"])}
          href={total > shown.length ? findHref(query, "people") : undefined}
        />
      ) : (
        <p className="text-sm text-ink-muted">
          {countLabel(total, ["neighbour", "neighbours"])} for{" "}
          <span className="font-semibold text-ink">&ldquo;{query}&rdquo;</span>
        </p>
      )}
      <ul className="flex flex-col gap-3">
        {shown.map((person) => (
          <li key={person.id}>
            <PersonResultCard
              person={person}
              communityName={communityLabel(person, viewer)}
              communityId={person.communityIds.find((id) => id === viewer.current?.id) ?? person.communityIds[0]}
              connection={connections.get(person.id) ?? { kind: "none" }}
            />
          </li>
        ))}
      </ul>
      {!preview && total > shown.length && (
        <ButtonLink href={findHref(query, "people", page + 1)} variant="secondary" scroll={false} className="self-center">
          Show more people
        </ButtonLink>
      )}
    </section>
  );
}

async function KnowledgeResults({
  query,
  multiCommunity,
  viewerId,
  page = 1,
  preview = false,
}: {
  query: string;
  multiCommunity: boolean;
  viewerId: string;
  page?: number;
  preview?: boolean;
}) {
  let search;
  try {
    search = await searchKnowledge(query);
  } catch {
    return preview ? (
      <section aria-label="Questions and answers" className="flex flex-col gap-3">
        <SectionHeading title="Questions & answers" count="" />
        <QuietNote>Search didn&rsquo;t work just now. Please try again in a moment.</QuietNote>
      </section>
    ) : (
      <EmptyState icon={AlertTriangle} tone="danger" title="Search didn't work just now">
        <p>Please try again in a moment.</p>
      </EmptyState>
    );
  }

  const total = search.results.length;

  if (total === 0) {
    return preview ? (
      <section aria-label="Questions and answers" className="flex flex-col gap-3">
        <SectionHeading title="Questions & answers" count="" />
        <QuietNote>
          Nobody has asked about this yet.{" "}
          <Link href="/ask" className="font-semibold text-primary-700 hover:underline">
            Ask your community
          </Link>
        </QuietNote>
      </section>
    ) : (
      <EmptyState
        icon={SearchX}
        title={`Nothing yet for “${query}”`}
        action={<ButtonLink href="/ask">Ask your community</ButtonLink>}
      >
        <p>Nobody has asked about this yet. Ask, and the answer will be here for the next person.</p>
      </EmptyState>
    );
  }

  const shown = await withBestReplies(search.results.slice(0, preview ? PREVIEW_ANSWERS : page * PAGE_SIZE));

  return (
    <section aria-label="Questions and answers" className="flex flex-col gap-3">
      {preview ? (
        <SectionHeading
          title="Questions & answers"
          count={countLabel(total, ["result", "results"])}
          href={total > shown.length ? findHref(query, "questions") : undefined}
        />
      ) : (
        <p className="text-sm text-ink-muted">
          {countLabel(total, ["result", "results"])} for <span className="font-semibold text-ink">&ldquo;{query}&rdquo;</span>
        </p>
      )}
      <ul className="flex flex-col gap-3">
        {shown.map((result) => (
          <li key={result.id}>
            <ResultCard result={result} multiCommunity={multiCommunity} viewerId={viewerId} />
          </li>
        ))}
      </ul>
      {!preview && total > shown.length && (
        <ButtonLink
          href={findHref(query, "questions", page + 1)}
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
