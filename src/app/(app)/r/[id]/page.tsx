import type { Metadata } from "next";
import { ArrowLeft, CheckCircle2, EyeOff, FlaskConical, Lock, MessageCircle, PartyPopper, Pencil } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CategoryLabel, categories } from "@/components/domain/category-icon";
import { ConnectButton } from "@/components/connections/connect-button";
import { ReportButton } from "@/components/moderation/report-button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { setContentHidden } from "@/app/actions/moderation";
import { ClearAskDraft } from "@/components/knowledge/clear-ask-draft";
import { DeleteRequestButton } from "@/components/knowledge/delete-request";
import { DeleteReplyButton, HelpfulButton, MarkSolutionButton, SolveControls } from "@/components/knowledge/reply-actions";
import { ReplyCard } from "@/components/knowledge/reply-card";
import { ReplyComposer } from "@/components/knowledge/reply-composer";
import { Notice } from "@/components/ui/notice";
import { Avatar } from "@/components/ui/avatar";
import { SampleBadge, StatusBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { getConnectionStates } from "@/lib/data/connections";
import { getCommunityMembers, getDiscoverableIds, getOwnProfileDetails } from "@/lib/data/people";
import { getRequest, previewRequest } from "@/lib/data/requests";
import { getViewer } from "@/lib/data/viewer";
import { DEMO_INVITE_CODE } from "@/lib/demo";
import { shortDate, timeAgo } from "@/lib/format";

export const metadata: Metadata = { title: "Request" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function RequestPage({ params, searchParams }: PageProps<"/r/[id]">) {
  return (
    <>
      <Link
        href="/community"
        className="mb-4 inline-flex items-center gap-1.5 rounded-full text-sm font-semibold text-ink-muted hover:text-ink"
      >
        <ArrowLeft aria-hidden className="size-4" />
        Requests
      </Link>
      <Suspense fallback={<RequestSkeleton />}>
        <RequestView params={params} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function RequestView({
  params,
  searchParams,
}: {
  params: PageProps<"/r/[id]">["params"];
  searchParams: PageProps<"/r/[id]">["searchParams"];
}) {
  const { id } = await params;
  const flags = await searchParams;
  if (!UUID.test(id)) notFound();

  const [viewer, request] = await Promise.all([getViewer(), getRequest(id)]);
  if (!request) return <NoAccess id={id} signedIn={Boolean(viewer)} isGuest={Boolean(viewer?.isGuest)} />;

  const askerFirst = request.author?.name.split(" ")[0] ?? "the asker";
  const solution = request.replies.find((r) => r.id === request.solvedReplyId);
  const sampleBy = (authorId: string | undefined) => request.isSample && authorId !== viewer?.id;
  const isOwner = Boolean(viewer && request.author?.id === viewer.id);
  const replyCount = request.replies.length;
  // Simulated demo replies don't count as neighbours' contributions for deleting.
  const realReplyCount = request.replies.filter((r) => !r.isSimulated).length;
  const community = viewer?.communities.find((c) => c.id === request.communityId);
  const canReply = Boolean(viewer && community && !isOwner && !request.isHidden);
  // Moderation exists only in real communities, for signed-up members.
  const isAdmin = community?.role === "admin" && !request.isSample;
  const canReport = Boolean(viewer && community && !viewer.isGuest && !request.isSample);

  // Who you could recommend, and what you could link when offering help.
  const [members, mine] =
    canReply && viewer && community
      ? await Promise.all([getCommunityMembers(community, viewer), getOwnProfileDetails(viewer)])
      : [[], null];

  // Only the person who asked can connect from replies on their request: with
  // a reply's author, or the GRPLY member it recommends (never an outside
  // name). The database checks all of this again when a request is sent.
  const connectable = viewer && community && isOwner
    ? [...new Set(request.replies.flatMap((r) => [r.author?.id, r.recommendedMember?.id]))].filter(
        (id): id is string => Boolean(id) && id !== viewer.id,
      )
    : [];
  const [states, discoverable] = await Promise.all([
    viewer ? getConnectionStates(viewer, connectable) : new Map(),
    getDiscoverableIds(connectable),
  ]);

  function connectFor(person: { id: string; name: string } | null, reply: { id: string }) {
    if (!isOwner || !viewer || !community || !person || person.id === viewer.id) return null;
    const state = states.get(person.id) ?? { kind: "none" as const };
    // Only what the database would accept: a new request to someone who can be
    // asked, or the existing request between you. Nothing when connected,
    // blocked, waiting out a removal or decline, or over today's limit.
    if (state.kind !== "none" && state.kind !== "requested" && state.kind !== "incoming") return null;
    if (state.kind === "none" && !discoverable.has(person.id)) return null;
    return (
      <ConnectButton
        key={`connect-${person.id}`}
        person={person}
        state={state}
        size="sm"
        variant="soft"
        label={`Connect with ${person.name.split(" ")[0]}`}
        context={{ requestId: request!.id, replyId: reply.id, title: request!.title }}
      />
    );
  }

  // What the viewer may do on each reply. The database enforces the same rules.
  function replyActions(reply: NonNullable<typeof request>["replies"][number]) {
    if (!viewer || !community) return undefined;
    const mineReply = reply.author?.id === viewer.id;
    const parts = [];
    if (!mineReply && reply.author) {
      parts.push(
        <HelpfulButton
          key="helpful"
          replyId={reply.id}
          count={reply.helpful.count}
          voted={reply.helpful.voterIds.includes(viewer.id)}
        />,
      );
    }
    if (isOwner && request!.status === "open" && !mineReply && reply.author) {
      parts.push(
        <MarkSolutionButton key="solve" requestId={request!.id} replyId={reply.id} name={reply.author.name.split(" ")[0]} />,
      );
    }
    if (mineReply && reply.id !== request!.solvedReplyId) parts.push(<DeleteReplyButton key="remove" replyId={reply.id} />);
    if (isAdmin && !reply.isHidden && !reply.isSimulated) {
      parts.push(
        <ConfirmDialog
          key="hide"
          triggerLabel="Hide"
          triggerIcon={<EyeOff aria-hidden className="size-4" />}
          triggerClassName="text-ink-subtle"
          iconNode={<EyeOff aria-hidden className="size-6" />}
          title="Hide this reply?"
          body={<p>It disappears for everyone except its author, and stops counting in search and &ldquo;Helped&rdquo;. You can unhide it from Reports.</p>}
          confirmLabel="Hide reply"
          pendingLabel="Hiding"
          action={setContentHidden}
          fields={{ type: "reply", target: reply.id, hidden: "true" }}
        />,
      );
    }
    if (canReport && !mineReply && reply.author && !reply.isSimulated) {
      parts.push(
        <ReportButton
          key="report"
          type="reply"
          targetId={reply.id}
          label={`Report ${reply.author.name.split(" ")[0]}'s reply`}
          iconOnly
          className="ml-auto"
        />,
      );
    }
    const connect = !mineReply && reply.author ? connectFor(reply.author, reply) : null;
    if (connect) parts.push(connect);
    return parts.length ? parts : undefined;
  }

  return (
    <div className="flex flex-col gap-6">
      {flags.posted === "1" && isOwner && (
        <>
          <ClearAskDraft communityId={request.communityId} />
          <Notice tone="success" icon={PartyPopper}>
            <span className="font-semibold">Your request is live in {request.communityName}.</span>{" "}
            {viewer?.isGuest
              ? "Demo: only you can see it. In a real community, neighbours would see it in the Requests feed."
              : "Neighbours will see it in the Requests feed."}
          </Notice>
        </>
      )}
      {flags.found === "1" && (
        <Notice tone="success" icon={CheckCircle2}>
          <span className="font-semibold">Glad an earlier answer helped.</span> Nothing new was posted. The useful reply
          is highlighted below.
        </Notice>
      )}
      {flags.edited === "1" && isOwner && (
        <Notice tone="success" icon={CheckCircle2}>
          <span className="font-semibold">Changes saved.</span> Your request now shows as edited.
        </Notice>
      )}

      {request.isHidden && (
        <div
          role="status"
          className="flex flex-wrap items-center gap-3 rounded-2xl border border-line-strong bg-sunken px-4 py-3 text-sm text-ink"
        >
          <EyeOff aria-hidden className="size-5 shrink-0 text-ink-muted" />
          <span className="min-w-0 flex-1">
            <span className="font-semibold">Hidden by a community admin.</span>{" "}
            {isOwner ? "Only you and the community's admins can see it." : "Only its author and the community's admins can see it."}
          </span>
          {isAdmin && (
            <ConfirmDialog
              triggerLabel="Unhide"
              triggerVariant="secondary"
              iconNode={<EyeOff aria-hidden className="size-6" />}
              tone="neutral"
              title="Show this request again?"
              body={<p>Members of {request.communityName} will be able to see and search it again.</p>}
              confirmLabel="Unhide"
              pendingLabel="Unhiding"
              action={setContentHidden}
              fields={{ type: "request", target: request.id, hidden: "false" }}
            />
          )}
        </div>
      )}

      <article className="rounded-3xl border border-line bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CategoryLabel slug={request.categorySlug} />
          <div className="flex items-center gap-1.5">
            {sampleBy(request.author?.id) && <SampleBadge />}
            <StatusBadge status={request.status} />
          </div>
        </div>

        <h1 className="mt-3 text-2xl font-extrabold leading-tight tracking-tight md:text-[1.75rem]">{request.title}</h1>

        <div className="mt-4 flex items-center gap-3">
          {request.author ? (
            <Link href={request.author.id === viewer?.id ? "/me" : `/p/${request.author.id}`} className="rounded-full">
              <Avatar name={request.author.name} src={request.author.avatarUrl} size="md" />
            </Link>
          ) : (
            <Avatar name="Former member" size="md" />
          )}
          <div className="min-w-0 text-sm">
            <p className="font-semibold text-ink">{request.author?.name ?? "Former member"}</p>
            {request.author?.headline && <p className="truncate text-ink-muted">{request.author.headline}</p>}
            <p className="text-xs text-ink-subtle">
              Asked{" "}
              <time dateTime={request.createdAt} title={shortDate(request.createdAt)}>
                {timeAgo(request.createdAt)}
              </time>{" "}
              in {request.communityName}
              {request.editedAt && " · edited"}
            </p>
          </div>
        </div>

        {request.body && <p className="mt-4 whitespace-pre-line text-[15px] leading-relaxed text-ink">{request.body}</p>}

        {!isOwner && (canReport || (isAdmin && !request.isHidden)) && (
          <div className="mt-4 flex flex-wrap items-center justify-end gap-1">
            {isAdmin && !request.isHidden && (
              <ConfirmDialog
                triggerLabel="Hide"
                triggerIcon={<EyeOff aria-hidden className="size-4" />}
                triggerClassName="text-ink-subtle"
                iconNode={<EyeOff aria-hidden className="size-6" />}
                title="Hide this request?"
                body={
                  <p>
                    It disappears from the feed, search and the Demand Pulse for everyone. Its author and the
                    community&apos;s admins can still open it, and you can unhide it later.
                  </p>
                }
                confirmLabel="Hide request"
                pendingLabel="Hiding"
                action={setContentHidden}
                fields={{ type: "request", target: request.id, hidden: "true" }}
              />
            )}
            {canReport && <ReportButton type="request" targetId={request.id} label="Report request" />}
          </div>
        )}

        {isOwner && (
          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-4">
            <span className="mr-auto text-xs font-semibold uppercase tracking-wider text-ink-subtle">Your request</span>
            <ButtonLink href={`/r/${request.id}/edit`} variant="secondary" size="sm" icon={<Pencil aria-hidden className="size-4" />}>
              Edit
            </ButtonLink>
            {realReplyCount === 0 && <DeleteRequestButton requestId={request.id} />}
            <SolveControls requestId={request.id} status={request.status} hasReplies={replyCount > 0} />
            {realReplyCount > 0 && request.status === "open" && (
              <p className="basis-full text-sm text-ink-muted">
                {realReplyCount === 1 ? "A neighbour has" : `${realReplyCount} neighbours have`} replied, so this discussion stays
                for others with the same question. If a reply sorted it, choose it below.
              </p>
            )}
          </div>
        )}
      </article>

      {request.status === "solved" && !solution && (
        <p className="flex items-start gap-3 rounded-2xl bg-marigold-50 p-4 text-sm text-marigold-800 ring-1 ring-marigold-200">
          <CheckCircle2 aria-hidden className="mt-0.5 size-5 shrink-0" />
          <span>
            <span className="font-bold">Solved.</span> {askerFirst} sorted it another way. The replies stay here for anyone
            with the same question.
          </span>
        </p>
      )}

      {solution && (
        <a
          href={`#reply-${solution.id}`}
          className="flex items-start gap-3 rounded-2xl bg-marigold-50 p-4 text-sm text-marigold-800 ring-1 ring-marigold-200 hover:bg-marigold-100"
        >
          <CheckCircle2 aria-hidden className="mt-0.5 size-5 shrink-0" />
          <span>
            <span className="font-bold">Solved.</span> {askerFirst} marked{" "}
            {solution.author ? `${solution.author.name.split(" ")[0]}'s` : "a"}{" "}
            {solution.kind === "recommend" && solution.outside
              ? `recommendation (${solution.outside.name}${solution.outside.trade ? `, ${solution.outside.trade.toLowerCase()}` : ""})`
              : "reply"}{" "}
            as what worked{solution.isSimulated ? " (a simulated demo reply)" : ""}.
          </span>
        </a>
      )}

      <section aria-labelledby="replies">
        <h2 id="replies" className="mb-3 flex items-center gap-2 text-lg font-bold">
          <MessageCircle aria-hidden className="size-5 text-primary-600" />
          {request.replies.length === 0
            ? "No replies yet"
            : `${request.replies.length} ${request.replies.length === 1 ? "reply" : "replies"}`}
        </h2>

        {request.replies.length > 0 ? (
          <div className="flex flex-col gap-3">
            {request.replies.map((reply) => (
              <ReplyCard
                key={reply.id}
                reply={reply}
                isSolution={reply.id === request.solvedReplyId}
                askerFirstName={askerFirst}
                showSampleBadge={sampleBy(reply.author?.id)}
                postedAgo={timeAgo(reply.createdAt)}
                actions={replyActions(reply)}
                recommendedAction={reply.recommendedMember ? connectFor(reply.recommendedMember, reply) : null}
              />
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-line-strong p-5 text-[15px] text-ink-muted">
            Nobody has replied yet. If you know someone who can help {askerFirst}, your answer will stay here for the
            next neighbour with the same question.
          </p>
        )}
      </section>

      {canReply && (
        <ReplyComposer
          requestId={request.id}
          askerFirstName={askerFirst}
          demoNote={Boolean(viewer?.isGuest && request.isSample)}
          members={members
            .filter((m) => m.id !== viewer?.id && m.id !== request.author?.id)
            .map((m) => ({
              id: m.id,
              name: m.name,
              headline: m.headline,
              offers: m.offerings.filter((o) => o.kind !== "interest").map((o) => o.label),
            }))}
          myOfferings={(mine?.offerings ?? [])
            .filter((o) => o.kind !== "interest" && o.visibility !== "hidden")
            .map((o) => ({ id: o.id, label: o.label }))}
        />
      )}
    </div>
  );
}

/** Shown when the viewer can't see the request: never reveals what was asked. */
async function NoAccess({ id, signedIn, isGuest }: { id: string; signedIn: boolean; isGuest: boolean }) {
  const preview = await previewRequest(id);
  if (!preview) notFound();

  const topic = categories[preview.categorySlug].label;

  if (preview.isSample) {
    return (
      <EmptyState
        icon={FlaskConical}
        title={isGuest ? "This demo post isn't visible to you" : "This request is from the GRPLY demo"}
        action={
          isGuest ? undefined : (
            <ButtonLink href={`/j/${DEMO_INVITE_CODE}`} size="lg" icon={<FlaskConical aria-hidden className="size-5" />}>
              Try the demo
            </ButtonLink>
          )
        }
      >
        <p>
          {isGuest
            ? "It was posted by another demo guest. Each guest explores the demo privately, so guests never see each other's posts."
            : `It's a sample request in ${preview.communityName} (${topic}). Explore the demo as a guest to see sample discussions like it.`}
        </p>
      </EmptyState>
    );
  }

  return (
    <EmptyState
      icon={Lock}
      title="This request is private to its community"
      action={
        signedIn ? undefined : (
          <ButtonLink href={`/sign-in?next=${encodeURIComponent(`/r/${id}`)}`} size="lg">
            Sign in
          </ButtonLink>
        )
      }
    >
      <p>
        It was posted in <span className="font-semibold text-ink">{preview.communityName}</span> ({topic}). Only
        members can read it.
      </p>
      <p className="mt-2">
        {isGuest
          ? "You're exploring the demo as a guest. Exit the demo and sign in to see your own community."
          : signedIn
            ? "Not a member yet? Ask the person who shared this link for the community's invite link."
            : "If you're a member, sign in to read it. Otherwise, ask the person who shared it for the community's invite link."}
      </p>
    </EmptyState>
  );
}

function RequestSkeleton() {
  return (
    <div role="status" className="flex flex-col gap-4">
      <span className="sr-only">Loading request…</span>
      <div className="rounded-3xl border border-line bg-surface p-6">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="mt-4 h-8 w-4/5" />
        <Skeleton className="mt-5 h-10 w-56" />
        <Skeleton className="mt-5 h-4 w-full" />
        <Skeleton className="mt-2 h-4 w-2/3" />
      </div>
      <Skeleton className="h-32 w-full rounded-2xl" />
    </div>
  );
}
