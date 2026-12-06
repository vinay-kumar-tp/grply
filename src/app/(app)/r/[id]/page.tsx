import type { Metadata } from "next";
import { ArrowLeft, CheckCircle2, FlaskConical, Lock, MessageCircle, PartyPopper, Pencil } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CategoryLabel, categories } from "@/components/domain/category-icon";
import { ClearAskDraft } from "@/components/knowledge/clear-ask-draft";
import { DeleteRequestButton } from "@/components/knowledge/delete-request";
import { ReplyCard } from "@/components/knowledge/reply-card";
import { Notice } from "@/components/ui/notice";
import { Avatar } from "@/components/ui/avatar";
import { SampleBadge, StatusBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ComingNext } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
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
      {flags.edited === "1" && isOwner && (
        <Notice tone="success" icon={CheckCircle2}>
          <span className="font-semibold">Changes saved.</span> Your request now shows as edited.
        </Notice>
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

        {isOwner && (
          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-4">
            <span className="mr-auto text-xs font-semibold uppercase tracking-wider text-ink-subtle">Your request</span>
            <ButtonLink href={`/r/${request.id}/edit`} variant="secondary" size="sm" icon={<Pencil aria-hidden className="size-4" />}>
              Edit
            </ButtonLink>
            {replyCount === 0 && <DeleteRequestButton requestId={request.id} />}
            {replyCount > 0 && (
              <p className="basis-full text-sm text-ink-muted">
                {replyCount === 1 ? "A neighbour has" : `${replyCount} neighbours have`} replied, so this discussion stays
                for others with the same question. Instead of deleting, you&apos;ll be able to mark it solved in the next update.
              </p>
            )}
          </div>
        )}
      </article>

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
            as what worked.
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
              />
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-line-strong p-5 text-[15px] text-ink-muted">
            Nobody has replied yet. If you know someone who can help {askerFirst}, your answer will stay here for the
            next neighbour with the same question.
          </p>
        )}
        <ComingNext>Replying, helpful votes and sharing arrive in the next stages</ComingNext>
      </section>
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
