import type { Metadata } from "next";
import { Globe2, Lock, SearchX } from "lucide-react";
import Link from "next/link";
import QRCode from "qrcode";
import { Suspense } from "react";
import { categories, type CategorySlug } from "@/components/domain/category-icon";
import { PersonCard } from "@/components/domain/person-card";
import { CommunityHeader } from "@/components/community/community-header";
import { InviteCard } from "@/components/community/invite-card";
import { NoCommunity, SignedOut } from "@/components/community/no-community";
import { EmptyState } from "@/components/ui/empty-state";
import { ComingNext } from "@/components/ui/page-header";
import { PersonCardSkeleton, Skeleton } from "@/components/ui/skeleton";
import { getCommunityMembers } from "@/lib/data/people";
import { getViewer } from "@/lib/data/viewer";
import { sharedContext } from "@/lib/people/context";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Community" };

export default function CommunityPage({ searchParams }: PageProps<"/community">) {
  return (
    <Suspense fallback={<CommunitySkeleton />}>
      <Community searchParams={searchParams} />
    </Suspense>
  );
}

async function Community({ searchParams }: { searchParams: PageProps<"/community">["searchParams"] }) {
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

  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
  const inviteUrl = `${site}/j/${community.inviteCode}`;
  const qrSvg = await QRCode.toString(inviteUrl, { type: "svg", margin: 1, color: { dark: "#1b1a17", light: "#ffffff" } });

  return (
    <div className="flex flex-col gap-8">
      <CommunityHeader
        name={community.name}
        description={community.description}
        locality={community.locality}
        city={community.city}
        kind={community.kind}
        isSample={community.isSample}
        memberCount={members.length}
      />

      <section aria-labelledby="members">
        <h2 id="members" className="mb-3 text-lg font-bold">
          Members
        </h2>

        {filters.length > 0 && (
          <nav aria-label="Filter by what people offer" className="-mx-4 mb-4 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
            <ul className="flex w-max gap-2 md:w-auto md:flex-wrap">
              <li>
                <FilterLink href="/community" active={!active}>
                  Everyone · {members.length}
                </FilterLink>
              </li>
              {filters.map(([slug, count]) => (
                <li key={slug}>
                  <FilterLink href={`/community?offer=${slug}`} active={active === slug}>
                    {categories[slug].label} · {count}
                  </FilterLink>
                </li>
              ))}
            </ul>
          </nav>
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
            <p>Try another category, or ask the community once requests open.</p>
          </EmptyState>
        )}
      </section>

      <InviteCard
        communityName={community.name}
        inviteUrl={inviteUrl}
        inviteCode={community.inviteCode}
        qrSvg={qrSvg}
        isSample={community.isSample}
      />

      <section className="rounded-3xl border border-line bg-surface p-5 sm:p-6">
        <h2 className="text-lg font-bold">Privacy in this community</h2>
        <ul className="mt-3 flex flex-col gap-3 text-[15px] text-ink-muted">
          <li className="flex gap-3">
            <Lock aria-hidden className="mt-0.5 size-5 shrink-0 text-primary-600" />
            Profiles and posts here are visible to members only.
          </li>
          <li className="flex gap-3">
            <Globe2 aria-hidden className="mt-0.5 size-5 shrink-0 text-primary-600" />
            {community.discoveryPolicy === "opted_in"
              ? "Members who choose to can be found by people in other communities, for what they offer only."
              : "Discovery beyond this community is off. Nobody outside can find members."}
          </li>
        </ul>
        <ComingNext>What the community needs most (Demand Pulse) arrives in Phase 4</ComingNext>
      </section>
    </div>
  );
}

function FilterLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      scroll={false}
      className={cn(
        "inline-flex h-9 items-center whitespace-nowrap rounded-full border px-3.5 text-sm font-medium transition-colors",
        active ? "border-ink bg-ink text-white" : "border-line-strong bg-surface text-ink hover:bg-sunken",
      )}
    >
      {children}
    </Link>
  );
}

function CommunitySkeleton() {
  return (
    <div role="status" className="flex flex-col gap-6">
      <span className="sr-only">Loading community…</span>
      <div>
        <Skeleton className="h-4 w-32" />
        <Skeleton className="mt-3 h-9 w-2/3" />
        <Skeleton className="mt-3 h-4 w-1/2" />
      </div>
      <PersonCardSkeleton />
      <PersonCardSkeleton />
      <PersonCardSkeleton />
    </div>
  );
}
