import type { Metadata } from "next";
import { AlertTriangle, ArrowLeft, Check, EyeOff, Eye, Flag, History, ShieldCheck, UserX, X } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { closeReports, removeMember, setContentHidden } from "@/app/actions/moderation";
import { NoCommunity, SignedOut } from "@/components/community/no-community";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterLink, FilterRow } from "@/components/ui/filter-link";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingList } from "@/components/ui/skeleton";
import {
  getHiddenContent,
  getModerationLog,
  getReportGroups,
  type HiddenItem,
  type ReportGroup,
} from "@/lib/data/moderation";
import { getViewer, type ViewerCommunity } from "@/lib/data/viewer";
import { reasonLabel } from "@/lib/moderation/rules";

export const metadata: Metadata = { title: "Reports" };

const targetLabels = { request: "Request", reply: "Reply", profile: "Profile" } as const;
const actionLabels: Record<string, string> = {
  hide_request: "hid a request",
  unhide_request: "unhid a request",
  hide_reply: "hid a reply",
  unhide_reply: "unhid a reply",
  resolve_report: "resolved a report",
  dismiss_report: "dismissed a report",
  remove_member: "removed a member",
  end_connections: "ended a removed member's connections here",
};
const replyKindLabels: Record<string, string> = {
  answer: "Answer",
  recommend: "Recommendation",
  offer: "Offer",
};

type View = "open" | "closed" | "hidden";

export default function ReportsPage({ searchParams }: PageProps<"/community/reports">) {
  return (
    <>
      <Link
        href="/community/about"
        className="mb-4 inline-flex items-center gap-1.5 rounded-full text-sm font-semibold text-ink-muted hover:text-ink"
      >
        <ArrowLeft aria-hidden className="size-4" />
        About
      </Link>
      <Suspense fallback={<LoadingList label="Loading reports" />}>
        <Reports searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Reports({ searchParams }: { searchParams: PageProps<"/community/reports">["searchParams"] }) {
  const viewer = await getViewer();
  if (!viewer) return <SignedOut />;
  if (!viewer.current) return <NoCommunity />;
  const community = viewer.current;

  // The database returns nothing to anyone else; this just explains why.
  if (community.role !== "admin" || community.isSample) {
    return (
      <EmptyState icon={ShieldCheck} title="Only community admins can see reports">
        <p>If something here worries you, use Report on the request, reply or profile. The admins will look at it.</p>
      </EmptyState>
    );
  }

  const requested = (await searchParams).view;
  const view: View = requested === "closed" || requested === "hidden" ? requested : "open";

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Reports"
        description={`Reports from members of ${community.name}. You see the reason and what was reported, never who reported it.`}
        className="mb-0"
      />
      <FilterRow label="Show" wrap>
        <li>
          <FilterLink href="/community/reports" active={view === "open"}>
            Open
          </FilterLink>
        </li>
        <li>
          <FilterLink href="/community/reports?view=closed" active={view === "closed"}>
            Closed
          </FilterLink>
        </li>
        <li>
          <FilterLink href="/community/reports?view=hidden" active={view === "hidden"}>
            Hidden content
          </FilterLink>
        </li>
      </FilterRow>

      <Suspense key={view} fallback={<LoadingList label={view === "hidden" ? "Loading hidden content" : "Loading reports"} />}>
        {view === "hidden" ? (
          <HiddenList communityId={community.id} />
        ) : (
          <ReportList community={community} open={view === "open"} viewerId={viewer.id} />
        )}
      </Suspense>

      <Suspense fallback={null}>
        <ActionLog communityId={community.id} />
      </Suspense>
    </div>
  );
}

async function ReportList({ community, open, viewerId }: { community: ViewerCommunity; open: boolean; viewerId: string }) {
  let groups: ReportGroup[];
  try {
    groups = await getReportGroups(community.id, open);
  } catch {
    return (
      <EmptyState icon={AlertTriangle} tone="danger" title="Reports didn't load">
        <p>Please try again in a moment.</p>
      </EmptyState>
    );
  }
  if (groups.length === 0) {
    return (
      <EmptyState icon={Flag} title={open ? "No open reports" : "No closed reports yet"}>
        <p>{open ? "When a member reports a request, a reply or a profile, it appears here." : "Reports you resolve or dismiss appear here."}</p>
      </EmptyState>
    );
  }
  return (
    <ul className="flex flex-col gap-3">
      {groups.map((group) => (
        <li key={group.key}>
          <ReportCard group={group} community={community} open={open} viewerId={viewerId} />
        </li>
      ))}
    </ul>
  );
}

function ReportCard({
  group,
  community,
  open,
  viewerId,
}: {
  group: ReportGroup;
  community: ViewerCommunity;
  open: boolean;
  viewerId: string;
}) {
  const person = group.person;
  const firstName = person?.name.split(" ")[0] ?? "them";
  const canHide = group.targetType !== "profile";
  const canRemove = person && person.isMember && !person.isAdmin && person.id !== viewerId;
  const openIds = group.reports.filter((r) => r.status === "open").map((r) => r.id);

  return (
    <article className="rounded-2xl border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex h-6 items-center rounded-full bg-sunken px-2.5 text-xs font-semibold text-ink-muted">
          {targetLabels[group.targetType]}
        </span>
        {group.hidden && (
          <span className="inline-flex h-6 items-center gap-1 rounded-full bg-sunken px-2.5 text-xs font-semibold text-ink-muted">
            <EyeOff aria-hidden className="size-3.5" />
            Hidden
          </span>
        )}
        {open && openIds.length > 1 && (
          <span className="text-xs font-semibold text-danger-700">Reported {openIds.length} times</span>
        )}
      </div>

      <div className="mt-2">
        {group.targetType === "profile" ? (
          <p className="text-[15px] font-semibold text-ink">{person?.name ?? "A former member"}</p>
        ) : (
          <>
            {group.title && <p className="text-[15px] font-semibold text-ink">{group.title}</p>}
            {group.excerpt && <p className="mt-0.5 line-clamp-3 text-sm text-ink-muted">{group.excerpt}</p>}
            <p className="mt-1 text-xs text-ink-subtle">
              {group.targetType === "reply" ? "Reply" : "Posted"} by {person?.name ?? "a former member"}
              {group.requestId && (
                <>
                  {" · "}
                  <Link href={`/r/${group.requestId}`} className="font-semibold text-primary-700 hover:underline">
                    Open the request
                  </Link>
                </>
              )}
            </p>
          </>
        )}
      </div>

      <ul className="mt-3 flex flex-col gap-2 rounded-xl bg-paper px-3.5 py-2.5 text-sm">
        {group.reports.map((r) => (
          <li key={r.id}>
            <span className="font-semibold text-ink">{reasonLabel(r.reason)}</span>
            <span className="text-ink-subtle"> · Reported {r.reportedWhen.toLowerCase()}</span>
            {!open && (
              <span className="text-ink-subtle">
                {" · "}
                {r.status === "dismissed" ? "Dismissed" : "Resolved"}
                {r.closedWhen && ` ${r.closedWhen.toLowerCase()}`}
              </span>
            )}
            {r.details && <p className="mt-0.5 text-ink-muted">&ldquo;{r.details}&rdquo;</p>}
          </li>
        ))}
      </ul>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {canHide &&
          (group.hidden ? (
            <UnhideButton type={group.targetType as "request" | "reply"} id={group.targetId} />
          ) : (
            <ConfirmDialog
              triggerLabel="Hide"
              triggerIcon={<EyeOff aria-hidden className="size-4" />}
              triggerVariant="secondary"
              iconNode={<EyeOff aria-hidden className="size-6" />}
              title={`Hide this ${group.targetType}?`}
              body={
                <p>
                  It disappears for everyone except its author and admins, and stops counting in search and totals. You
                  can unhide it later.
                </p>
              }
              confirmLabel={`Hide ${group.targetType}`}
              pendingLabel="Hiding"
              action={setContentHidden}
              fields={{ type: group.targetType, target: group.targetId, hidden: "true" }}
            />
          ))}
        {canRemove && (
          <ConfirmDialog
            triggerLabel={`Remove ${firstName}`}
            triggerIcon={<UserX aria-hidden className="size-4" />}
            triggerVariant="secondary"
            iconNode={<UserX aria-hidden className="size-6" />}
            title={`Remove ${firstName} from ${community.name}?`}
            body={
              <ul className="list-disc space-y-1 pl-5">
                <li>They lose access to this community straight away.</li>
                <li>
                  Their connections with members here end and pending requests are cancelled, so shared contact details
                  stop at once.
                </li>
                <li>They and members here can&apos;t find or ask to connect with each other through other communities.</li>
                <li>They can&apos;t rejoin with any invite code unless the GRPLY team restores them. Connections don&apos;t come back.</li>
                <li>Their past posts stay; hide any you need to separately.</li>
              </ul>
            }
            confirmLabel="Remove member"
            pendingLabel="Removing"
            action={removeMember}
            fields={{ community: community.id, userId: person!.id }}
          />
        )}
        {open && openIds.length > 0 && (
          <span className="ml-auto flex flex-wrap gap-2">
            <ConfirmDialog
              triggerLabel="Dismiss"
              triggerIcon={<X aria-hidden className="size-4" />}
              iconNode={<X aria-hidden className="size-6" />}
              tone="neutral"
              title="Dismiss these reports?"
              body={<p>Use this when nothing needs to change. The reports move to Closed.</p>}
              confirmLabel="Dismiss"
              pendingLabel="Dismissing"
              action={closeReports}
              fields={{ reports: openIds.join(","), dismiss: "true" }}
            />
            <ConfirmDialog
              triggerLabel="Mark resolved"
              triggerIcon={<Check aria-hidden className="size-4" />}
              triggerVariant="soft"
              iconNode={<Check aria-hidden className="size-6" />}
              tone="neutral"
              title="Mark these reports resolved?"
              body={<p>Use this once you&apos;ve dealt with it. The reports move to Closed.</p>}
              confirmLabel="Mark resolved"
              pendingLabel="Saving"
              action={closeReports}
              fields={{ reports: openIds.join(","), dismiss: "false" }}
            />
          </span>
        )}
      </div>
      {person?.isAdmin && (
        <p className="mt-2 text-xs text-ink-subtle">Admins can&apos;t remove other admins. Contact the GRPLY team if needed.</p>
      )}
    </article>
  );
}

async function ActionLog({ communityId }: { communityId: string }) {
  const log = await getModerationLog(communityId);
  if (log.length === 0) return null;
  return (
    <section aria-labelledby="moderation-log" className="rounded-2xl border border-line bg-surface p-4">
      <h2 id="moderation-log" className="flex items-center gap-2 text-sm font-bold text-ink">
        <History aria-hidden className="size-4 text-primary-600" />
        Recent actions
      </h2>
      <p className="mt-0.5 text-xs text-ink-subtle">Visible to this community&apos;s admins only.</p>
      <ul className="mt-3 flex flex-col gap-1.5 text-sm text-ink-muted">
        {log.map((a, i) => (
          // Newest first; the log has no other stable key to show.
          <li key={i}>
            <span className="font-semibold text-ink">{a.actorName ?? "A former admin"}</span> {actionLabels[a.action] ?? a.action}
            <span className="text-ink-subtle"> · {a.when}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function UnhideButton({ type, id }: { type: "request" | "reply"; id: string }) {
  return (
    <ConfirmDialog
      triggerLabel="Unhide"
      triggerIcon={<Eye aria-hidden className="size-4" />}
      triggerVariant="secondary"
      iconNode={<Eye aria-hidden className="size-6" />}
      tone="neutral"
      title={`Show this ${type} again?`}
      body={<p>Members will be able to see it again, and it will count in search and totals.</p>}
      confirmLabel="Unhide"
      pendingLabel="Unhiding"
      action={setContentHidden}
      fields={{ type, target: id, hidden: "false" }}
    />
  );
}

async function HiddenList({ communityId }: { communityId: string }) {
  let items: HiddenItem[];
  try {
    items = await getHiddenContent(communityId);
  } catch {
    return (
      <EmptyState icon={AlertTriangle} tone="danger" title="Hidden content didn't load">
        <p>Please try again in a moment.</p>
      </EmptyState>
    );
  }
  if (items.length === 0) {
    return (
      <EmptyState icon={EyeOff} title="Nothing is hidden">
        <p>Requests and replies you hide appear here, reported or not, so you can review or unhide them.</p>
      </EmptyState>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-ink-muted">
        Hidden content is out of the feed, search and totals for everyone. Its author still sees it with a note. Hidden
        replies don&apos;t show in request threads, even for admins: review them here.
      </p>
      <ul className="flex flex-col gap-3">
        {items.map((item) => (
          <li key={`${item.type}:${item.id}`}>
            <HiddenCard item={item} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function HiddenCard({ item }: { item: HiddenItem }) {
  const isReply = item.type === "reply";
  return (
    <article className="rounded-2xl border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex h-6 items-center rounded-full bg-sunken px-2.5 text-xs font-semibold text-ink-muted">
          {isReply ? (replyKindLabels[item.replyKind ?? ""] ?? "Reply") : "Request"}
        </span>
        <span className="inline-flex h-6 items-center gap-1 rounded-full bg-sunken px-2.5 text-xs font-semibold text-ink-muted">
          <EyeOff aria-hidden className="size-3.5" />
          Hidden
        </span>
      </div>

      <div className="mt-2">
        {isReply ? (
          <p className="text-xs text-ink-subtle">
            On <span className="font-semibold text-ink-muted">{item.requestTitle}</span>
            {item.requestHidden && " (this request is hidden too)"}
          </p>
        ) : (
          <p className="text-[15px] font-semibold text-ink">{item.requestTitle}</p>
        )}
        {item.body && <p className="mt-1 whitespace-pre-line break-words text-sm text-ink">{item.body}</p>}
        <p className="mt-1 text-xs text-ink-subtle">
          {isReply ? "Reply" : "Posted"} by {item.authorName ?? "a former member"}
          {" · "}
          <Link href={`/r/${item.requestId}`} className="font-semibold text-primary-700 hover:underline">
            Open the request
          </Link>
        </p>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <UnhideButton type={item.type} id={item.id} />
      </div>
    </article>
  );
}
