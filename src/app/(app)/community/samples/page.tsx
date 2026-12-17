import type { Metadata } from "next";
import { Compass, MapPin, SearchX, Users } from "lucide-react";
import { Suspense } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Input } from "@/components/ui/field";
import { SampleBadge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { getSampleCommunityDirectory } from "@/lib/data/sample-community-directory";
import { getViewer } from "@/lib/data/viewer";
import { DEMO_INVITE_CODE } from "@/lib/demo";

export const metadata: Metadata = {
  title: "Sample communities",
  description: "Explore fictional Bengaluru sample communities as a GRPLY guest.",
};

export default function SampleCommunitiesPage({ searchParams }: PageProps<"/community/samples">) {
  return (
    <Suspense fallback={<DirectorySkeleton />}>
      <Directory searchParams={searchParams} />
    </Suspense>
  );
}

async function Directory({
  searchParams,
}: {
  searchParams: PageProps<"/community/samples">["searchParams"];
}) {
  const viewer = await getViewer();
  if (!viewer || !viewer.isGuest) {
    return (
      <EmptyState
        icon={Compass}
        title={viewer ? "Explore sample groups as a guest" : "Try GRPLY as a guest"}
        action={
          <ButtonLink href={`/j/${DEMO_INVITE_CODE}`} size="lg" icon={<Compass aria-hidden className="size-5" />}>
            Start the guest demo
          </ButtonLink>
        }
      >
        <p>The sample directory is only available in the guest demo. It contains fictional communities and profiles.</p>
      </EmptyState>
    );
  }

  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 80) : "";
  const requestedCategory = typeof params.category === "string" ? params.category : "";
  const communities = await getSampleCommunityDirectory();
  const categories = [...new Set(communities.map((community) => community.category))].sort((a, b) => a.localeCompare(b));
  const category = categories.includes(requestedCategory) ? requestedCategory : "";
  const needle = query.toLocaleLowerCase();
  const filtered = communities.filter((community) => {
    if (category && community.category !== category) return false;
    if (!needle) return true;
    return [community.name, community.description ?? "", community.category, community.locality ?? ""]
      .join(" ")
      .toLocaleLowerCase()
      .includes(needle);
  });

  return (
    <div className="mx-auto max-w-5xl">
      <header className="mb-6">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">Explore sample communities</h1>
          <SampleBadge />
        </div>
        <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-ink-muted">
          Browse fictional Bengaluru groups by interest or locality. Join any group as a guest to explore its sample
          profiles and offerings.
        </p>
        <p className="mt-2 text-sm text-ink-subtle">All communities and members here are sample data, not verified people.</p>
      </header>

      <form method="get" action="/community/samples" className="mb-6 grid gap-4 rounded-2xl border border-line bg-surface p-4 sm:grid-cols-[minmax(0,1fr)_minmax(12rem,0.65fr)_auto] sm:items-end">
        <Field label="Search communities">
          {(props) => <Input {...props} type="search" name="q" placeholder="Try photography or Whitefield" defaultValue={query} />}
        </Field>
        <Field label="Community type">
          {(props) => (
            <select
              {...props}
              name="category"
              defaultValue={category}
              className="h-12 w-full rounded-xl border border-line-strong bg-surface px-4 text-base text-ink focus:border-primary-500 focus:outline-none focus:ring-4 focus:ring-primary-500/15"
            >
              <option value="">All types</option>
              {categories.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Button type="submit" size="lg">Search</Button>
      </form>

      <p className="mb-4 text-sm font-medium text-ink-muted" aria-live="polite">
        Showing {filtered.length} of {communities.length} sample communities
      </p>

      {filtered.length ? (
        <ul className="grid gap-3 md:grid-cols-2">
          {filtered.map((community) => (
            <li key={community.community_id} className="flex flex-col rounded-2xl border border-line bg-surface p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full bg-primary-50 px-3 py-1 text-xs font-semibold text-primary-800">{community.category}</span>
                <span className="inline-flex items-center gap-1.5 text-sm text-ink-muted">
                  <Users aria-hidden className="size-4" />
                  {Number(community.member_count)} sample members
                </span>
              </div>
              <h2 className="mt-3 text-lg font-bold text-ink">{community.name}</h2>
              {community.locality && (
                <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-ink-muted">
                  <MapPin aria-hidden className="size-4" />
                  {community.locality}
                </p>
              )}
              {community.description && <p className="mt-3 flex-1 text-sm leading-relaxed text-ink-muted">{community.description}</p>}
              <div className="mt-5">
                <ButtonLink href={`/j/${community.invite_code}`} variant="secondary" size="sm">
                  Explore this group
                </ButtonLink>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={SearchX}
          title="No sample communities match"
          action={<ButtonLink href="/community/samples" variant="secondary">Clear filters</ButtonLink>}
        >
          <p>Try a different search or community type.</p>
        </EmptyState>
      )}
    </div>
  );
}

function DirectorySkeleton() {
  return (
    <div role="status" aria-label="Loading sample communities">
      <Skeleton className="mb-3 h-9 w-2/3" />
      <Skeleton className="mb-6 h-12 w-full" />
      <div className="grid gap-3 md:grid-cols-2">
        <Skeleton className="h-52 rounded-2xl" />
        <Skeleton className="h-52 rounded-2xl" />
      </div>
    </div>
  );
}
