import type { Metadata } from "next";
import { CheckCircle2, Compass, Inbox, SearchX } from "lucide-react";
import { Suspense } from "react";
import { categories, type CategorySlug } from "@/components/domain/category-icon";
import { RequestCard } from "@/components/domain/request-card";
import { CommunityTop } from "@/components/community/community-top";
import { NoCommunity, SignedOut } from "@/components/community/no-community";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterLink, FilterRow } from "@/components/ui/filter-link";
import { Notice } from "@/components/ui/notice";
import { ButtonLink } from "@/components/ui/button";
import { LoadingList, Skeleton } from "@/components/ui/skeleton";
import { countMembers } from "@/lib/data/people";
import { getFeed, getFeedCategories, type RequestStatus } from "@/lib/data/requests";
import { getViewer } from "@/lib/data/viewer";
import { timeAgo } from "@/lib/format";

export const metadata: Metadata = { title: "Community requests" };

const statuses: { value: RequestStatus | null; label: string }[] = [
  { value: null, label: "All" },
  { value: "open", label: "Open" },
  { value: "solved", label: "Solved" },
];

export default function CommunityFeedPage({ searchParams }: PageProps<"/community">) {
  return (
    <Suspense
      fallback={
        <>
          <Skeleton className="mb-3 h-9 w-2/3" />
          <Skeleton className="mb-6 h-11 w-full" />
          <LoadingList label="Loading requests" />
        </>
      }
    >
      <Feed searchParams={searchParams} />
    </Suspense>
  );
}

function feedHref(status: RequestStatus | null, category: CategorySlug | null) {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (category) params.set("category", category);
  const query = params.toString();
  return query ? `/community?${query}` : "/community";
}

async function Feed({ searchParams }: { searchParams: PageProps<"/community">["searchParams"] }) {
  const viewer = await getViewer();
  if (!viewer) return <SignedOut />;
  if (!viewer.current) {
    return viewer.isGuest ? (
      <EmptyState
        icon={Compass}
        title="Explore the sample communities"
        action={<ButtonLink href="/community/samples" size="lg">Browse sample groups</ButtonLink>}
      >
        <p>Choose a fictional community to see what GRPLY can do in different local settings.</p>
      </EmptyState>
    ) : (
      <NoCommunity />
    );
  }

  const community = viewer.current;
  const params = await searchParams;
  const status = params.status === "open" || params.status === "solved" ? params.status : null;
  const category =
    typeof params.category === "string" && params.category in categories ? (params.category as CategorySlug) : null;

  const [items, feedCategories, memberCount] = await Promise.all([
    getFeed(community, { status: status ?? undefined, category: category ?? undefined }),
    getFeedCategories(community),
    countMembers(community.id),
  ]);
  const filtered = status !== null || category !== null;

  return (
    <>
      <CommunityTop community={community} memberCount={memberCount} active="requests" />
      {viewer.isGuest && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
          <p className="text-sm text-ink-muted">Want to explore another local use case?</p>
          <ButtonLink href="/community/samples" variant="secondary" size="sm" icon={<Compass aria-hidden className="size-4" />}>
            Browse sample communities
          </ButtonLink>
          {process.env.GRPLY_PRIVATE_DEMO === "true" && (
            <ButtonLink href="/community/new" variant="secondary" size="sm">Create a demo community</ButtonLink>
          )}
        </div>
      )}
      {params.deleted === "1" && (
        <div className="mb-5">
          <Notice tone="success" icon={CheckCircle2}>
            <span className="font-semibold">Request deleted.</span> It no longer appears anywhere in GRPLY.
          </Notice>
        </div>
      )}
      {params.error === "cleanup" && (
        <p role="alert" className="mb-5 rounded-xl bg-danger-50 px-4 py-3 text-sm text-danger-700">
          We couldn&apos;t remove your private demo communities, so your session is still active. Please try exiting again.
        </p>
      )}

      {feedCategories.length > 0 && (
        <div className="mb-5 flex flex-col gap-3">
          <FilterRow label="Filter by status">
            {statuses.map((s) => (
              <li key={s.label}>
                <FilterLink href={feedHref(s.value, category)} active={status === s.value}>
                  {s.label}
                </FilterLink>
              </li>
            ))}
          </FilterRow>
          <FilterRow label="Filter by category">
            <li>
              <FilterLink href={feedHref(status, null)} active={category === null}>
                All topics
              </FilterLink>
            </li>
            {feedCategories.map((slug) => (
              <li key={slug}>
                <FilterLink href={feedHref(status, slug)} active={category === slug}>
                  {categories[slug].label}
                </FilterLink>
              </li>
            ))}
          </FilterRow>
        </div>
      )}

      {items.length > 0 ? (
        <div className="flex flex-col gap-3">
          {items.map((item) => (
            <RequestCard
              key={item.id}
              href={`/r/${item.id}`}
              title={item.title}
              excerpt={item.body ?? undefined}
              category={item.categorySlug}
              status={item.status}
              author={{ name: item.author?.name ?? "Former member", avatarUrl: item.author?.avatarUrl }}
              postedAgo={timeAgo(item.createdAt)}
              edited={item.edited}
              replyCount={item.replyCount}
              helpfulCount={item.helpfulCount}
              solvedBy={item.solvedBy}
              isSample={community.isSample && item.author?.id !== viewer.id}
            />
          ))}
        </div>
      ) : filtered ? (
        <EmptyState icon={SearchX} title="Nothing matches these filters">
          <p>Try another topic, or switch back to all requests.</p>
        </EmptyState>
      ) : (
        <EmptyState icon={Inbox} title="No requests yet" action={<ButtonLink href="/ask">Ask the first question</ButtonLink>}>
          <p>Nobody in {community.name} has asked anything yet. Your question could start it.</p>
        </EmptyState>
      )}
    </>
  );
}
