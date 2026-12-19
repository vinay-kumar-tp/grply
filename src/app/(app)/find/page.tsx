import type { Metadata } from "next";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CircleDot,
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
import { DiscoveryRequestPanel } from "@/components/discovery/request-form";
import { Marked } from "@/components/domain/marked";
import { NoCommunity, SignedOut } from "@/components/community/no-community";
import { PersonResultCard } from "@/components/people/person-result-card";
import { SponsoredCard } from "@/components/promotions/sponsored-card";
import { SampleBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterLink, FilterRow } from "@/components/ui/filter-link";
import { PageHeader } from "@/components/ui/page-header";
import { SearchBar } from "@/components/ui/search-bar";
import { LoadingList } from "@/components/ui/skeleton";
import { getConnectionStates } from "@/lib/data/connections";
import {
  getDiscoveryCategories,
  getDiscoveryDestinations,
  getDiscoveryUnlockQuote,
  getMyDiscoveryRequests,
  getUnlockedDiscoveryProfiles,
  searchDiscoveryCommunities,
} from "@/lib/data/discovery";
import { searchPeople, type PersonResult } from "@/lib/data/people-search";
import { getEligibleSearchPromotion } from "@/lib/data/promotions";
import { searchKnowledge, withBestReplies, type KnowledgeResult } from "@/lib/data/search";
import type {
  DiscoveryCategory,
  DiscoveryCommunityPreview,
  DiscoveryDestination,
  DiscoveryRequest,
  DiscoveryUnlockPanelData,
} from "@/lib/discovery/types";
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
  { id: "beyond", label: "Across GRPLY" },
];

function findHref(query: string, tab: Tab, page = 1, destination?: string) {
  const params = new URLSearchParams({ q: query });
  if (tab !== "all") params.set("type", tab);
  if (page > 1) params.set("page", String(page));
  if (destination && tab === "beyond") params.set("destination", destination);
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
            ? "Ask another community’s admins for permission to search later. This does not open its feed or member list."
            : tab === "all"
              ? `Local results from ${viewer.current.name} appear first, followed by eligible sponsored results and community suggestions.`
              : `Search stays within ${viewer.current.name}. Contact details are never shown here.`}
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
                <PeopleResults query={query} viewer={viewer} communityId={viewer.current.id} preview />
              </Suspense>
              <Suspense key={`answers:${query}`} fallback={<LoadingList label="Searching answers" />}>
                <KnowledgeResults
                  query={query}
                  communityId={viewer.current.id}
                  viewerId={viewer.id}
                  multiCommunity={false}
                  preview
                />
              </Suspense>
              <Suspense key={`sponsored:${query}`} fallback={<LoadingList label="Checking sponsored results" />}>
                <SponsoredResults query={query} communityId={viewer.current.id} isSample={viewer.current.isSample} />
              </Suspense>
              <Suspense key={`across:${query}`} fallback={<LoadingList label="Loading community discovery" />}>
                <AcrossResults
                  query={query}
                  viewer={viewer}
                  sourceCommunityId={viewer.current.id}
                  isGuest={viewer.isGuest}
                  preview
                />
              </Suspense>
            </div>
          ) : tab === "beyond" ? (
            <Suspense key={`beyond:${query}`} fallback={<LoadingList label="Loading community discovery" />}>
              <AcrossResults
                query={query}
                viewer={viewer}
                sourceCommunityId={viewer.current.id}
                isGuest={viewer.isGuest}
                selectedDestination={typeof params.destination === "string" ? params.destination : undefined}
              />
            </Suspense>
          ) : tab === "people" ? (
            <Suspense key={`people:${query}:${page}`} fallback={<LoadingList label="Finding neighbours" />}>
              <PeopleResults query={query} viewer={viewer} communityId={viewer.current.id} page={page} />
            </Suspense>
          ) : (
            <Suspense key={`answers:${query}:${page}`} fallback={<LoadingList label="Searching answers" />}>
              <KnowledgeResults
                query={query}
                communityId={viewer.current.id}
                viewerId={viewer.id}
                multiCommunity={false}
                page={page}
              />
            </Suspense>
          )}
        </>
      )}
    </div>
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

async function SponsoredResults({
  query,
  communityId,
  isSample,
}: {
  query: string;
  communityId: string;
  isSample: boolean;
}) {
  let promotion;
  try {
    promotion = isSample ? await getEligibleSearchPromotion(query, communityId) : null;
  } catch {
    return (
      <section aria-label="Sponsored" className="flex flex-col gap-3">
        <SectionHeading title="Sponsored" count="" />
        <QuietNote>Sponsored search didn&rsquo;t work just now. Please try again in a moment.</QuietNote>
      </section>
    );
  }

  if (!promotion) {
    return (
      <section aria-label="Sponsored" className="flex flex-col gap-3">
        <SectionHeading title="Sponsored" count="" />
        <QuietNote>No sponsored result matches &ldquo;{query}&rdquo;.</QuietNote>
      </section>
    );
  }

  return (
    <section aria-label="Sponsored" className="flex flex-col gap-3">
      <SectionHeading title="Sponsored" count="1 result" />
      <SponsoredCard {...promotion} campaignId={promotion.campaignId} communityId={communityId} />
    </section>
  );
}

async function AcrossResults({
  query,
  viewer,
  sourceCommunityId,
  isGuest,
  preview = false,
  selectedDestination,
}: {
  query: string;
  viewer: Viewer;
  sourceCommunityId: string;
  isGuest: boolean;
  preview?: boolean;
  selectedDestination?: string;
}) {
  if (preview) {
    if (viewer.current?.discoveryPolicy === "opted_in") {
      let suggestions: DiscoveryCommunityPreview[];
      try {
        suggestions = await searchDiscoveryCommunities(sourceCommunityId, query);
      } catch {
        return (
          <section aria-label="Across GRPLY" className="flex flex-col gap-3">
            <SectionHeading title="Across GRPLY" count="" />
            <p role="alert" className="rounded-2xl bg-danger-50 px-4 py-3 text-sm text-danger-700">
              Community suggestions could not be loaded. Please try again.
            </p>
          </section>
        );
      }

      return (
        <section aria-label="Across GRPLY" className="flex flex-col gap-3">
          <SectionHeading title="Across GRPLY" count="" />
          <CommunitySuggestions query={query} suggestions={suggestions.slice(0, 3)} isSample={viewer.current.isSample} />
          <ButtonLink href={findHref(query, "beyond")} prefetch={false} variant="secondary" className="self-start">
            Explore all available communities
          </ButtonLink>
        </section>
      );
    }

    return (
      <section aria-label="Across GRPLY" className="flex flex-col gap-3">
        <SectionHeading title="Across GRPLY" count="" />
        <div className="rounded-3xl border border-line bg-surface p-5 sm:p-6">
          <p className="text-[15px] leading-relaxed text-ink-muted">
            Your community has not enabled cross-community discovery. Its admin can enable it in Community → About.
          </p>
          <ButtonLink href={findHref(query, "beyond")} variant="secondary" className="mt-4">
            Explore communities
          </ButtonLink>
        </div>
      </section>
    );
  }

  let discoveryData: [DiscoveryDestination[], DiscoveryCategory[], DiscoveryRequest[], DiscoveryCommunityPreview[]];
  try {
    discoveryData = await Promise.all([
      getDiscoveryDestinations(sourceCommunityId),
      getDiscoveryCategories(),
      getMyDiscoveryRequests(),
      viewer.current?.discoveryPolicy === "opted_in"
        ? searchDiscoveryCommunities(sourceCommunityId, query)
        : Promise.resolve([]),
    ]);
  } catch {
    return (
      <section aria-label="Across GRPLY" className="flex flex-col gap-3">
        <h2 className="text-lg font-bold">Across GRPLY</h2>
        <p role="alert" className="rounded-2xl border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-800">
          Community discovery requests could not be loaded. Please try again.
        </p>
      </section>
    );
  }

  const [destinations, categories, requests, suggestions] = discoveryData;
  const unlockEntries = await Promise.all(
    requests
      .filter((request) => request.status === "approved_for_matching")
      .map(async (request) => {
        try {
          const quote = await getDiscoveryUnlockQuote(request.request_id);
          const profiles =
            quote.state === "unlocked" ? await getUnlockedDiscoveryProfiles(request.request_id) : [];
          const connectionStates =
            quote.state === "unlocked"
              ? Object.fromEntries(await getConnectionStates(viewer, profiles.map((profile) => profile.candidate_id)))
              : {};
          return [request.request_id, { quote, profiles, connectionStates, loadError: false }] as const;
        } catch {
          return [
            request.request_id,
            { quote: null, profiles: [], connectionStates: {}, loadError: true } satisfies DiscoveryUnlockPanelData,
          ] as const;
        }
      }),
  );
  const unlockData = Object.fromEntries(unlockEntries);

  return (
    <>
      <section aria-label="Suggested communities" className="flex flex-col gap-3">
        <h2 className="text-lg font-bold">Relevant communities</h2>
        {viewer.current?.discoveryPolicy === "opted_in" ? (
          <CommunitySuggestions query={query} suggestions={suggestions} isSample={viewer.current.isSample} />
        ) : (
          <QuietNote>Your community admin must enable cross-community discovery before suggestions can be shown.</QuietNote>
        )}
      </section>
      <DiscoveryRequestPanel
        query={query}
        destinations={destinations}
        categories={categories}
        requests={requests}
        unlockData={unlockData}
        selectedDestination={selectedDestination}
      />
      {isGuest && (
        <ButtonLink href="/community/samples" variant="secondary" className="w-fit">
          Explore sample communities
        </ButtonLink>
      )}
    </>
  );
}

function CommunitySuggestions({
  query,
  suggestions,
  isSample,
}: {
  query: string;
  suggestions: DiscoveryCommunityPreview[];
  isSample: boolean;
}) {
  return (
    <>
      <p className="text-sm text-ink-muted">
        {isSample ? "Fictional demo communities. " : ""}
        Based on opted-in, visible offerings; relevance is an estimate, not a guarantee of available members.
        Admin approval is required before matching.
      </p>
      {suggestions.length ? (
        <ul className="flex flex-col gap-3">
          {suggestions.map((community) => (
            <li key={community.community_id} className="rounded-2xl border border-line bg-surface p-4">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-bold">{community.name}</h3>
                {isSample && <SampleBadge />}
              </div>
              <p className="mt-1 text-sm text-ink-muted">
                {community.relevance === "strong" ? "Strong topic match" : "Related topic match"}
                {community.category ? ` · ${community.category}` : ""}
              </p>
              <p className="mt-3 rounded-xl bg-sunken px-3 py-2 text-sm text-ink-muted">
                Member identities stay private. A community admin must approve matching first.
              </p>
              <ButtonLink
                href={findHref(query, "beyond", 1, community.community_id)}
                prefetch={false}
                variant="secondary"
                size="sm"
                className="mt-3"
              >
                Ask this community&rsquo;s admin
              </ButtonLink>
            </li>
          ))}
        </ul>
      ) : (
        <QuietNote>No community preview is available for &ldquo;{query}&rdquo; right now.</QuietNote>
      )}
    </>
  );
}

async function PeopleResults({
  query,
  viewer,
  communityId,
  page = 1,
  preview = false,
}: {
  query: string;
  viewer: Viewer;
  communityId: string;
  page?: number;
  preview?: boolean;
}) {
  let search;
  try {
    search = await searchPeople(query, { communityId });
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
  communityId,
  multiCommunity,
  viewerId,
  page = 1,
  preview = false,
}: {
  query: string;
  communityId: string;
  multiCommunity: boolean;
  viewerId: string;
  page?: number;
  preview?: boolean;
}) {
  let search;
  try {
    search = await searchKnowledge(query, { communityId });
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
