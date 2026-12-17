import type { Metadata } from "next";
import { AlertTriangle, ArrowLeft, Clock3, Globe2, Handshake, Inbox, Info, Send, UserMinus, XCircle } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { NoCommunity, SignedOut } from "@/components/community/no-community";
import {
  AnswerButtons,
  BlockButton,
  RemoveConnectionButton,
  SimulateAnswer,
  SimulateIncoming,
  WithdrawButton,
} from "@/components/connections/request-actions";
import { SharedContact } from "@/components/connections/shared-contact";
import { Avatar } from "@/components/ui/avatar";
import { SampleBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterLink, FilterRow } from "@/components/ui/filter-link";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingList } from "@/components/ui/skeleton";
import { COOLDOWN_DAYS } from "@/lib/connections/rules";
import { getInbox, type ConnectionItem, type Inbox as InboxData } from "@/lib/data/connections";
import { getOwnProfileDetails } from "@/lib/data/people";
import { getViewer, type Viewer } from "@/lib/data/viewer";
import { shortDate, timeAgo } from "@/lib/format";

export const metadata: Metadata = { title: "Connections" };

type Tab = "requests" | "sent" | "connected";

export default function ConnectionsPage({ searchParams }: PageProps<"/me/connections">) {
  return (
    <>
      <Link
        href="/me"
        className="mb-4 inline-flex items-center gap-1.5 rounded-full text-sm font-semibold text-ink-muted hover:text-ink"
      >
        <ArrowLeft aria-hidden className="size-4" />
        Me
      </Link>
      <PageHeader
        title="Connections"
        description="Neighbours who asked to connect, requests you sent, and people you're connected with."
      />
      <Suspense fallback={<LoadingList label="Loading connections" />}>
        <Connections searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Connections({ searchParams }: { searchParams: PageProps<"/me/connections">["searchParams"] }) {
  const viewer = await getViewer();
  if (!viewer) return <SignedOut />;
  if (!viewer.current) return <NoCommunity />;
  if (!viewer.profile.onboarded) redirect("/onboarding");

  const params = await searchParams;
  const tab: Tab = params.tab === "sent" || params.tab === "connected" ? params.tab : "requests";

  let inbox: InboxData;
  try {
    inbox = await getInbox(viewer);
  } catch {
    return (
      <EmptyState icon={AlertTriangle} tone="danger" title="Connections didn't load">
        <p>Please try again in a moment.</p>
      </EmptyState>
    );
  }

  const pendingSent = inbox.sent.filter((i) => i.status === "pending").length;
  const tabs: { id: Tab; label: string }[] = [
    { id: "requests", label: `Requests${inbox.incoming.length ? ` · ${inbox.incoming.length}` : ""}` },
    { id: "sent", label: `Sent${pendingSent ? ` · ${pendingSent}` : ""}` },
    { id: "connected", label: `Connected${inbox.connected.length ? ` · ${inbox.connected.length}` : ""}` },
  ];

  return (
    <div className="flex flex-col gap-5">
      <FilterRow label="Connections">
        {tabs.map((t) => (
          <li key={t.id}>
            <FilterLink href={t.id === "requests" ? "/me/connections" : `/me/connections?tab=${t.id}`} active={tab === t.id}>
              {t.label}
            </FilterLink>
          </li>
        ))}
      </FilterRow>

      {tab === "requests" && <Requests items={inbox.incoming} viewer={viewer} />}
      {tab === "sent" && <Sent items={inbox.sent} viewer={viewer} />}
      {tab === "connected" && <Connected items={inbox.connected} ended={inbox.ended} viewer={viewer} />}
    </div>
  );
}

function Requests({ items, viewer }: { items: ConnectionItem[]; viewer: Viewer }) {
  if (items.length === 0) {
    return (
      <EmptyState icon={Inbox} title="No requests waiting" action={viewer.isGuest ? <SimulateIncoming /> : undefined}>
        <p>When a neighbour asks to connect with you, their request and note show up here.</p>
      </EmptyState>
    );
  }
  return (
    <section aria-label="Requests to you" className="flex flex-col gap-3">
      <p className="text-sm text-ink-muted">
        Accept to connect. They&apos;ll see your contact only if you&apos;ve chosen to share it with connections.
      </p>
      <ul className="flex flex-col gap-3">
        {items.map((item) => (
          <li key={item.requestId}>
            <ItemCard item={item} actions={<AnswerButtons requestId={item.requestId} name={item.person.name} />} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Sent({ items, viewer }: { items: ConnectionItem[]; viewer: Viewer }) {
  if (items.length === 0) {
    return (
      <EmptyState icon={Send} title="You haven't asked anyone yet" action={<ButtonLink href="/find">Find people</ButtonLink>}>
        <p>Find a neighbour who offers what you need, open their profile and tap Connect.</p>
      </EmptyState>
    );
  }
  return (
    <section aria-label="Requests you sent" className="flex flex-col gap-3">
      <ul className="flex flex-col gap-3">
        {items.map((item) => {
          const firstName = item.person.name.split(" ")[0];
          return (
            <li key={item.requestId}>
              <ItemCard
                item={item}
                status={
                  item.status === "pending" ? (
                    <StatusPill icon={Clock3} tone="wait">
                      Waiting for {firstName}
                    </StatusPill>
                  ) : (
                    <StatusPill icon={XCircle} tone="muted">
                      Not accepted
                    </StatusPill>
                  )
                }
                actions={
                  item.status === "pending" ? (
                    <div className="flex w-full flex-col gap-2">
                      <div>
                        <WithdrawButton requestId={item.requestId} name={item.person.name} />
                      </div>
                      {viewer.isGuest && <SimulateAnswer requestId={item.requestId} name={item.person.name} />}
                    </div>
                  ) : undefined
                }
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

async function Connected({
  items,
  ended,
  viewer,
}: {
  items: (ConnectionItem & { contact: InboxData["connected"][number]["contact"] })[];
  ended: ConnectionItem[];
  viewer: Viewer;
}) {
  const { contact: own } = await getOwnProfileDetails(viewer);
  const sharing = Boolean(own?.shareWithConnections);

  return (
    <section aria-label="Your connections" className="flex flex-col gap-3">
      <p className="flex items-start gap-2 rounded-2xl bg-paper px-4 py-3 text-sm text-ink-muted">
        <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-primary-600" />
        <span>
          A connection means you both agreed to connect. It isn&apos;t a recommendation or a guarantee of anyone&apos;s
          work.
        </span>
      </p>
      {!sharing && (
        <p className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-ink-muted">
          <span>
            {own ? "You aren't sharing your contact with connections." : "You haven't added a contact method."}{" "}
            Your connections can&apos;t reach you outside GRPLY.
          </span>
          <Link href="/me/edit" className="font-semibold text-primary-700 hover:underline">
            Choose what to share
          </Link>
        </p>
      )}

      {items.length === 0 ? (
        <EmptyState icon={Handshake} title="No connections yet" action={<ButtonLink href="/find">Find people</ButtonLink>}>
          <p>When someone accepts your request, or you accept theirs, they appear here.</p>
        </EmptyState>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((item) => (
            <li key={item.requestId}>
              <ItemCard
                item={item}
                status={
                  <StatusPill icon={Handshake} tone="ok">
                    Connected {timeAgo(item.respondedAt ?? item.createdAt)}
                  </StatusPill>
                }
                showTime={false}
                actions={
                  <>
                    <SharedContact
                      contact={item.contact}
                      name={item.person.name}
                      isSample={item.person.isSample}
                      crossCommunity={item.crossCommunity}
                      className="w-full"
                    />
                    <RemoveConnectionButton userId={item.person.id} name={item.person.name} />
                  </>
                }
              />
            </li>
          ))}
        </ul>
      )}

      {ended.length > 0 && <Ended items={ended} />}
    </section>
  );
}

/** Connections removed in the last 30 days, so both people know where things stand. */
function Ended({ items }: { items: ConnectionItem[] }) {
  return (
    <section aria-labelledby="ended" className="mt-3 flex flex-col gap-2">
      <h2 id="ended" className="text-sm font-bold text-ink-muted">
        Ended recently
      </h2>
      <ul className="flex flex-col gap-2">
        {items.map((item) => {
          const firstName = item.person.name.split(" ")[0];
          const when = item.removedAt ?? item.createdAt;
          const again = new Date(Date.parse(when) + COOLDOWN_DAYS * 24 * 3600 * 1000).toISOString();
          return (
            <li
              key={item.requestId}
              className="flex items-start gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-ink-muted"
            >
              <UserMinus aria-hidden className="mt-0.5 size-4 shrink-0 text-ink-subtle" />
              <span>
                {item.person.profileVisible ? (
                  <Link href={`/p/${item.person.id}`} className="font-semibold text-ink hover:underline">
                    {item.person.name}
                  </Link>
                ) : (
                  <span className="font-semibold text-ink">{item.person.name}</span>
                )}
                {item.removedByMe
                  ? ` · You removed this connection ${timeAgo(when)}. You can send ${firstName} a new connection request, subject to the usual limits and eligibility.`
                  : ` · ${firstName} ended this connection ${timeAgo(when)}. You can ask to connect again after ${shortDate(again)}.`}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const pillTones = {
  wait: "bg-primary-50 text-primary-800",
  ok: "bg-success-50 text-success-700",
  muted: "bg-sunken text-ink-muted",
} as const;

function StatusPill({ icon: Icon, tone, children }: { icon: typeof Clock3; tone: keyof typeof pillTones; children: ReactNode }) {
  return (
    <span className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-semibold ${pillTones[tone]}`}>
      <Icon aria-hidden className="size-3.5" />
      {children}
    </span>
  );
}

function ItemCard({
  item,
  status,
  actions,
  showTime = true,
}: {
  item: ConnectionItem;
  status?: ReactNode;
  actions?: ReactNode;
  /** Connected cards already say when in their status. */
  showTime?: boolean;
}) {
  const { person } = item;
  const context = item.requestContext
    ? null
    : [item.communityName && `Via ${item.communityName}`, item.offeringLabel && `about ${item.offeringLabel}`]
        .filter(Boolean)
        .join(" · ");

  return (
    <article className="rounded-2xl border border-line bg-surface p-4">
      <div className="flex gap-3.5">
        {person.profileVisible ? (
          <Link href={`/p/${person.id}`} className="shrink-0 rounded-full" tabIndex={-1} aria-hidden>
            <Avatar name={person.name} src={person.avatarUrl} size="lg" />
          </Link>
        ) : (
          <Avatar name={person.name} src={person.avatarUrl} size="lg" />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 className="truncate text-[17px] font-bold text-ink">
              {/* Across communities there is no profile to open, only what they chose to show. */}
              {person.profileVisible ? (
                <Link href={`/p/${person.id}`} className="hover:underline">
                  {person.name}
                </Link>
              ) : (
                person.name
              )}
            </h3>
            {person.isSample && <SampleBadge />}
            {item.isSimulated && (
              <span className="inline-flex h-5 items-center rounded-full bg-sunken px-2 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                Simulated
              </span>
            )}
          </div>
          {person.headline && <p className="mt-0.5 text-sm text-ink-muted">{person.headline}</p>}
          {!person.profileVisible && person.externalOfferings.length > 0 && (
            <p className="mt-0.5 text-sm text-ink-muted">Offers {person.externalOfferings.join(" · ")}</p>
          )}
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-subtle">
            {status}
            {item.crossCommunity && (
              <span className="inline-flex items-center gap-1 font-medium text-primary-700">
                <Globe2 aria-hidden className="size-3.5" />
                Another community
              </span>
            )}
            {item.requestContext ? (
              <Link href={`/r/${item.requestContext.id}`} className="hover:text-ink hover:underline">
                Related to &ldquo;{item.requestContext.title}&rdquo;
              </Link>
            ) : (
              context && <span>{context}</span>
            )}
            {showTime && <span>{timeAgo(item.createdAt)}</span>}
          </div>
        </div>
      </div>

      {item.note ? (
        <blockquote className="mt-3 rounded-xl bg-paper px-3.5 py-2.5 text-[15px] leading-relaxed text-ink">
          {item.note}
        </blockquote>
      ) : (
        <p className="mt-3 text-sm italic text-ink-subtle">No note</p>
      )}

      {(actions || !person.profileVisible) && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {actions}
          {/* No profile page to block from, so offer it here. */}
          {!person.profileVisible && <BlockButton userId={person.id} name={person.name} blocked={false} />}
        </div>
      )}
    </article>
  );
}
