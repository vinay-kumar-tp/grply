import type { Metadata } from "next";
import { AlertTriangle, CircleDot, FlaskConical, Info, Repeat, TrendingUp } from "lucide-react";
import { Suspense, type ReactNode } from "react";
import { categories, type CategorySlug } from "@/components/domain/category-icon";
import { CommunityTop } from "@/components/community/community-top";
import { NoCommunity, SignedOut } from "@/components/community/no-community";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterLink, FilterRow } from "@/components/ui/filter-link";
import { Skeleton } from "@/components/ui/skeleton";
import { countMembers } from "@/lib/data/people";
import { getPulse } from "@/lib/data/pulse";
import { getViewer } from "@/lib/data/viewer";
import { MIN_AUTHORS, parseWindow, PULSE_WINDOWS, type PulseItem, type PulseWindow } from "@/lib/pulse/pulse";

export const metadata: Metadata = { title: "Demand Pulse" };

const NOT_ENOUGH = "Not enough community activity to show this insight yet.";

export default function PulsePage({ searchParams }: PageProps<"/community/pulse">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-3xl" />}>
      <Pulse searchParams={searchParams} />
    </Suspense>
  );
}

async function Pulse({ searchParams }: { searchParams: PageProps<"/community/pulse">["searchParams"] }) {
  const viewer = await getViewer();
  if (!viewer) return <SignedOut />;
  if (!viewer.current) return <NoCommunity />;

  const community = viewer.current;
  const days = parseWindow((await searchParams).days);
  const memberCount = await countMembers(community.id);

  return (
    <>
      <CommunityTop community={community} memberCount={memberCount} active="pulse" />
      <div className="flex flex-col gap-5">
        <section>
          <h2 className="text-lg font-bold">Demand Pulse</h2>
          <p className="mt-1 text-[15px] leading-relaxed text-ink-muted">
            What neighbours in {community.name} have been asking for, as totals by topic. A topic appears only when at
            least {MIN_AUTHORS} different neighbours asked about it, so nobody can be singled out. Individual requests are
            never shown here.
          </p>
        </section>

        {community.isSample && (
          <p className="flex items-start gap-2 rounded-2xl border border-dashed border-marigold-500 bg-marigold-50 px-4 py-3 text-sm text-marigold-800">
            <FlaskConical aria-hidden className="mt-0.5 size-4 shrink-0" />
            <span>
              <span className="font-semibold">Sample insight.</span> Based on the example requests in this demo
              community, not real activity.
            </span>
          </p>
        )}

        <FilterRow label="Time period" wrap>
          {PULSE_WINDOWS.map((d) => (
            <li key={d}>
              <FilterLink href={d === 30 ? "/community/pulse" : `/community/pulse?days=${d}`} active={days === d}>
                Last {d} days
              </FilterLink>
            </li>
          ))}
        </FilterRow>

        <Suspense key={days} fallback={<Skeleton className="h-72 w-full rounded-3xl" />}>
          <Sections communityId={community.id} days={days} />
        </Suspense>

        <HowItsCounted />
      </div>
    </>
  );
}

async function Sections({ communityId, days }: { communityId: string; days: PulseWindow }) {
  let pulse;
  try {
    pulse = await getPulse(communityId, days);
  } catch {
    return (
      <EmptyState icon={AlertTriangle} tone="danger" title="The Pulse didn't load">
        <p>Please try again in a moment.</p>
      </EmptyState>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <PulseCard
        id="pulse-top"
        icon={TrendingUp}
        title="Most asked about"
        explain={`Requests created in the last ${days} days, by topic.`}
        items={pulse.top}
        unit="requests"
      />
      <PulseCard
        id="pulse-open"
        icon={CircleDot}
        title="Still marked open"
        explain={`Requests from the last ${days} days that the person who asked hasn't marked solved. Someone may still have helped them privately.`}
        items={pulse.open}
        unit="still open"
      />
      <PulseCard
        id="pulse-recurring"
        icon={Repeat}
        title="Keeps coming up"
        explain="Asked about in each of the last three months. Always based on the last 90 days, whichever period is selected."
        items={pulse.recurring}
        unit="requests in 90 days"
      />
    </div>
  );
}

function PulseCard({
  id,
  icon: Icon,
  title,
  explain,
  items,
  unit,
}: {
  id: string;
  icon: typeof TrendingUp;
  title: string;
  explain: string;
  items: PulseItem[];
  unit: string;
}) {
  return (
    <section aria-labelledby={id} className="rounded-3xl border border-line bg-surface p-5 sm:p-6">
      <h3 id={id} className="flex items-center gap-2 text-[17px] font-bold">
        <Icon aria-hidden className="size-5 text-primary-600" />
        {title}
      </h3>
      <p className="mt-1 text-sm text-ink-muted">{explain}</p>
      {items.length === 0 ? (
        <p className="mt-4 rounded-2xl bg-paper px-4 py-3 text-sm text-ink-muted">{NOT_ENOUGH}</p>
      ) : (
        <ol className="mt-4 flex flex-col divide-y divide-line">
          {items.map((item, i) => (
            <PulseRowView key={item.slug} rank={i + 1} item={item} unit={unit} />
          ))}
        </ol>
      )}
    </section>
  );
}

function PulseRowView({ rank, item, unit }: { rank: number; item: PulseItem; unit: string }) {
  const known = (item.slug in categories) ? categories[item.slug as CategorySlug] : null;
  const Icon = known?.icon;
  return (
    <li className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
      <span className="w-5 shrink-0 text-sm font-bold text-ink-subtle">{rank}</span>
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-50 text-primary-600">
        {Icon ? <Icon aria-hidden className="size-4" /> : null}
      </span>
      {/* Phones: the count sits under the topic so neither is cut off; wider screens: side by side. */}
      <span className="min-w-0 flex-1 sm:flex sm:items-center sm:justify-between sm:gap-3">
        <span className="block truncate text-[15px] font-semibold text-ink">{item.label}</span>
        <span className="block text-sm text-ink-muted sm:shrink-0">
          <span className="font-semibold text-ink">{item.band}</span> {unit}
        </span>
      </span>
    </li>
  );
}

function HowItsCounted() {
  const rules: ReactNode[] = [
    `A topic shows only when at least ${MIN_AUTHORS} different neighbours asked in it during the period. Many requests from one person don't count as more people.`,
    "Numbers are ranges (5–9, 10–19 and so on), never exact. Comparing periods can still show rough changes, such as a topic no longer having five different people asking.",
    "Counted: requests posted in this community. Not counted: replies, helpful votes, deleted or hidden requests, and guests trying the demo.",
    "Topics are the categories people choose when they ask. Solved or open is the request's status today; a reopened request counts as open again.",
    "Only members of this community see its Pulse. Nothing is shared with other communities.",
  ];
  return (
    <details className="rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-ink-muted">
      <summary className="flex cursor-pointer items-center gap-2 font-semibold text-ink">
        <Info aria-hidden className="size-4 text-primary-600" />
        How this is counted
      </summary>
      <ul className="mt-3 list-disc space-y-1.5 pl-5">
        {rules.map((rule, i) => (
          <li key={i}>{rule}</li>
        ))}
      </ul>
    </details>
  );
}
