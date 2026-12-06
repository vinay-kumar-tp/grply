"use client";

import { CheckCircle2, RotateCcw, ThumbsUp, Trash2 } from "lucide-react";
import { useOptimistic, useState, useTransition } from "react";
import { deleteReply, markSolved, reopenRequest, toggleHelpful } from "@/app/actions/participation";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function useAction() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const run = (fn: () => Promise<{ ok: true } | { ok: false; message: string }>) =>
    start(async () => {
      setError(undefined);
      const result = await fn();
      if (!result.ok) setError(result.message);
    });
  return { pending, error, run };
}

function ErrorText({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="basis-full text-sm font-medium text-danger-600">
      {message}
    </p>
  );
}

/** Helpful toggle: instant feedback, confirmed by the server. */
export function HelpfulButton({ replyId, count, voted }: { replyId: string; count: number; voted: boolean }) {
  const { pending, error, run } = useAction();
  const [optimistic, setOptimistic] = useOptimistic({ count, voted });

  return (
    <>
      <button
        type="button"
        aria-pressed={optimistic.voted}
        disabled={pending}
        onClick={() =>
          run(async () => {
            setOptimistic({ count: optimistic.count + (optimistic.voted ? -1 : 1), voted: !optimistic.voted });
            return toggleHelpful(replyId);
          })
        }
        className={cn(
          "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition-colors active:scale-[0.98]",
          optimistic.voted
            ? "border-primary-600 bg-primary-600 text-white"
            : "border-line-strong bg-surface text-ink hover:bg-sunken",
        )}
      >
        <ThumbsUp aria-hidden className="size-4" />
        {optimistic.voted ? "Helpful" : "This is helpful"}
        {optimistic.count > 0 && <span className="tabular-nums opacity-80">· {optimistic.count}</span>}
      </button>
      <ErrorText message={error} />
    </>
  );
}

/** For the asker: choose this reply as the one that solved it. */
export function MarkSolutionButton({ requestId, replyId, name }: { requestId: string; replyId: string; name: string }) {
  const { pending, error, run } = useAction();
  return (
    <>
      <Button
        variant="soft"
        size="sm"
        loading={pending}
        disabled={pending}
        icon={<CheckCircle2 aria-hidden className="size-4" />}
        onClick={() => run(() => markSolved(requestId, replyId))}
      >
        {name}&apos;s reply solved it
      </Button>
      <ErrorText message={error} />
    </>
  );
}

/** For the asker: solved without any of the replies, or reopen. */
export function SolveControls({ requestId, status, hasReplies }: { requestId: string; status: "open" | "solved"; hasReplies: boolean }) {
  const { pending, error, run } = useAction();
  if (status === "solved") {
    return (
      <>
        <Button
          variant="secondary"
          size="sm"
          loading={pending}
          disabled={pending}
          icon={<RotateCcw aria-hidden className="size-4" />}
          onClick={() => run(() => reopenRequest(requestId))}
        >
          Reopen
        </Button>
        <ErrorText message={error} />
      </>
    );
  }
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        loading={pending}
        disabled={pending}
        icon={<CheckCircle2 aria-hidden className="size-4" />}
        onClick={() => run(() => markSolved(requestId, null))}
      >
        {hasReplies ? "Sorted another way" : "Mark solved"}
      </Button>
      <ErrorText message={error} />
    </>
  );
}

/** For the replier: remove your own reply (not once it's the chosen solution). */
export function DeleteReplyButton({ replyId }: { replyId: string }) {
  const { pending, error, run } = useAction();
  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (window.confirm("Remove your reply? This can't be undone.")) run(() => deleteReply(replyId));
        }}
        className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-ink-subtle hover:bg-danger-50 hover:text-danger-700"
      >
        <Trash2 aria-hidden className="size-4" />
        Remove
      </button>
      <ErrorText message={error} />
    </>
  );
}
