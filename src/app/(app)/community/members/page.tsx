import type { Metadata } from "next";
import { SearchX } from "lucide-react";
import { Suspense } from "react";
import { categories, type CategorySlug } from "@/components/domain/category-icon";
import { PersonCard } from "@/components/domain/person-card";
import { CommunityTop } from "@/components/community/community-top";
import { NoCommunity, SignedOut } from "@/components/community/no-community";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterLink, FilterRow } from "@/components/ui/filter-link";
import { PersonCardSkeleton, Skeleton } from "@/components/ui/skeleton";
import { getCommunityMembers } from "@/lib/data/people";
import { getViewer } from "@/lib/data/viewer";
import { sharedContext } from "@/lib/people/context";

export const metadata: Metadata = { title: "Members" };

export default function MembersPage({ searchParams }: PageProps<"/community/members">) {
  return (
    <Suspense fallback={<MembersSkeleton />}>
      <Members searchParams={searchParams} />
    </Suspense>
  );
}

async function Members({ searchParams }: { searchParams: PageProps<"/community/members">["searchParams"] }) {
  const viewer = await getViewer();
  if (!viewer) return <SignedOut />;
  if (!viewer.current) return <NoCommunity />;

  const community = viewer.current;
  const filter = (await searchParams).offer;
  const active = typeof filter === "string" && filter in categories ? (filter as CategorySlug) : null;

  const members = await getCommunityMembers(community, viewer);
  const me = members.find((m) => m.id === viewer.id);
  const myInterests = (me?.offerings ?? []).filter((o) => o.kind === "interest").map((o) => o.label);

  // Categories people here actually offer, for the filter row.
  const counts = new Map<CategorySlug, number>();
  for (const person of members) {
    const slugs = new Set(person.offerings.filter((o) => o.kind !== "interest" && o.categorySlug).map((o) => o.categorySlug!));
    for (const slug of slugs) counts.set(slug, (counts.get(slug) ?? 0) + 1);
  }
  const filters = [...counts.entries()].sort((a, b) => b[1] - a[1]);

  const shown = members
    .filter((m) => !active || m.offerings.some((o) => o.categorySlug === active))
    // People who offer more come first; you appear last in your own directory.
    .sort((a, b) => Number(a.id === viewer.id) - Number(b.id === viewer.id) || b.offerings.length - a.offerings.length);

  return (
    <>
      <CommunityTop community={community} memberCount={members.length} active="members" />

      {filters.length > 0 && (
        <div className="mb-4">
        <FilterRow label="Filter by what people offer">
            <li>
              <FilterLink href="/community/members" active={!active}>
                Everyone · {members.length}
              </FilterLink>
            </li>
            {filters.map(([slug, count]) => (
              <li key={slug}>
                <FilterLink href={`/community/members?offer=${slug}`} active={active === slug}>
                  {categories[slug].label} · {count}
                </FilterLink>
              </li>
            ))}
        </FilterRow>
        </div>
      )}

      {shown.length > 0 ? (
        <div className="flex flex-col gap-3">
          {shown.map((person) => {
            const interests = person.offerings.filter((o) => o.kind === "interest").map((o) => o.label);
            const offers = person.offerings
              .filter((o) => o.kind !== "interest")
              .sort((a, b) => Number(b.categorySlug === active) - Number(a.categorySlug === active))
              .slice(0, 3);
            const isMe = person.id === viewer.id;
            return (
              <PersonCard
                key={person.id}
                href={isMe ? "/me" : `/p/${person.id}`}
                name={isMe ? `${person.name} (you)` : person.name}
                avatarUrl={person.avatarUrl}
                headline={person.headline ?? undefined}
                isSample={person.isSample}
                offerings={offers.map((o) => ({
                  kind: o.kind,
                  label: o.label,
                  highlighted: active !== null && o.categorySlug === active,
                }))}
                context={
                  isMe
                    ? []
                    : sharedContext({ sharedCommunities: [], viewerInterests: myInterests, memberInterests: interests, limit: 2 })
                }
              />
            );
          })}
        </div>
      ) : (
        <EmptyState icon={SearchX} title="Nobody offers this yet">
          <p>Try another category, or ask the community.</p>
        </EmptyState>
      )}
    </>
  );
}


function MembersSkeleton() {
  return (
    <div role="status" className="flex flex-col gap-4">
      <span className="sr-only">Loading members…</span>
      <Skeleton className="h-9 w-2/3" />
      <Skeleton className="h-11 w-full" />
      <PersonCardSkeleton />
      <PersonCardSkeleton />
    </div>
  );
}
