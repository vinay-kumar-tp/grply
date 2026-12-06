"use client";

import { ArrowRight, CheckCircle2, CircleDot, FlaskConical, MessageCircle, Search, ThumbsUp, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  openSuggestion,
  recordSuggestionChoice,
  suggestSimilar,
  type Suggestion,
  type SuggestionDetail,
} from "@/app/actions/search";
import { Button } from "@/components/ui/button";
import { MIN_WORDS_FOR_SUGGESTIONS, tokenize } from "@/lib/search/query";
import { cn } from "@/lib/utils";

const labels = {
  "very-similar": { text: "Very similar", className: "bg-primary-600 text-white" },
  related: { text: "Related", className: "bg-primary-50 text-primary-800" },
} as const;

type Props = {
  title: string;
  body: string;
  communityId: string;
  communityName: string;
  excludeId?: string;
  /** Called before leaving because an earlier answer solved it. */
  onSolved: () => void;
  /** Called after "Still need help, continue". */
  onContinue: () => void;
};

/**
 * Earlier requests in this community that look like what's being asked.
 * Results are keyed to the words they were fetched for, so stale results
 * never show once the text has changed.
 */
export function SimilarRequests({ title, body, communityId, communityName, excludeId, onSolved, onContinue }: Props) {
  const titleWords = tokenize(title);
  const words = titleWords.length >= MIN_WORDS_FOR_SUGGESTIONS ? titleWords : tokenize(`${title} ${body}`);
  const key = words.length >= MIN_WORDS_FOR_SUGGESTIONS ? `${communityId}:${words.join(" ")}` : null;

  const [result, setResult] = useState<{ key: string; ok: boolean; items: Suggestion[] } | null>(null);
  const latest = useRef<string | null>(null);

  useEffect(() => {
    latest.current = key;
    if (!key) return;
    const timer = setTimeout(async () => {
      const response = await suggestSimilar({ title, body, communityId, excludeId });
      // Ignore answers for text that has since changed.
      if (latest.current === key) {
        setResult({ key, ok: response.ok, items: response.ok ? response.suggestions : [] });
      }
    }, 450);
    return () => clearTimeout(timer);
    // `key` captures the meaningful words; title/body changes that don't change them don't refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, communityId, excludeId]);

  const [detail, setDetail] = useState<SuggestionDetail | null>(null);
  const [loading, startLoading] = useTransition();
  const [leaving, startLeaving] = useTransition();
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();

  if (!key) return null;
  const current = result?.key === key ? result : null;

  function open(id: string) {
    setDetail(null);
    dialog.current?.showModal();
    startLoading(async () => setDetail(await openSuggestion(id)));
  }

  function solvedIt(item: SuggestionDetail) {
    startLeaving(async () => {
      await recordSuggestionChoice({ requestId: item.id, communityId, choice: "solved" });
      onSolved();
      const solution = item.replies.find((r) => r.isSolution) ?? item.replies[0];
      router.push(`/r/${item.id}?found=1${solution ? `#reply-${solution.id}` : ""}`);
    });
  }

  function continueAsking(item: SuggestionDetail | null) {
    dialog.current?.close();
    if (item) void recordSuggestionChoice({ requestId: item.id, communityId, choice: "continued" });
    onContinue();
  }

  return (
    <section aria-live="polite" aria-label="Similar requests" className="rounded-2xl border border-line bg-paper p-4">
      {!current ? (
        <p className="flex items-center gap-2 text-sm text-ink-muted">
          <Search aria-hidden className="size-4 animate-pulse text-primary-600" />
          Checking whether {communityName} has asked this before…
        </p>
      ) : !current.ok ? (
        <p className="text-sm text-ink-muted">
          We couldn&apos;t check for similar requests just now. Your request is safe; you can still post it.
        </p>
      ) : current.items.length === 0 ? (
        <p className="flex items-center gap-2 text-sm text-ink-muted">
          <CheckCircle2 aria-hidden className="size-4 text-success-600" />
          Nothing like this has been asked in {communityName} yet.
        </p>
      ) : (
        <>
          <p className="text-sm font-semibold text-ink">Already asked in {communityName}</p>
          <p className="mb-3 text-xs text-ink-muted">An earlier answer might help you now. You can still post yours.</p>
          <ul className="flex flex-col gap-2">
            {current.items.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => open(item.id)}
                  className="w-full rounded-xl border border-line bg-surface p-3 text-left transition-colors hover:border-line-strong hover:shadow-soft"
                >
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-bold", labels[item.label].className)}>
                      {labels[item.label].text}
                    </span>
                    <Status status={item.status} />
                    <span className="inline-flex items-center gap-1 text-xs text-ink-muted">
                      <MessageCircle aria-hidden className="size-3.5" />
                      {item.replyCount} {item.replyCount === 1 ? "reply" : "replies"}
                    </span>
                  </span>
                  <span className="mt-1.5 block font-semibold leading-snug text-ink">{item.title}</span>
                  {item.reply && (
                    <span className="mt-1 block text-sm text-ink-muted">
                      {item.reply.isSolution ? "What worked: " : ""}
                      <span className="text-ink">{item.reply.author ? `${item.reply.author.split(" ")[0]}: ` : ""}</span>
                      {item.reply.firstLine}
                    </span>
                  )}
                  <span className="mt-2 block text-xs text-ink-subtle">Matched: {item.matchedWords.join(", ")}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      <dialog
        ref={dialog}
        aria-labelledby="suggestion-title"
        className="m-auto max-h-[85dvh] w-[calc(100%-1.5rem)] max-w-lg overflow-hidden rounded-3xl border border-line bg-surface p-0 text-ink shadow-lift backdrop:bg-ink/40 backdrop:backdrop-blur-sm"
      >
        <div className="flex max-h-[85dvh] flex-col">
          <div className="flex items-center justify-between border-b border-line px-5 py-3">
            <p className="text-sm font-semibold text-ink-muted">Asked before in {communityName}</p>
            <button
              type="button"
              aria-label="Close"
              onClick={() => continueAsking(null)}
              className="grid size-9 place-items-center rounded-full text-ink-subtle hover:bg-sunken hover:text-ink"
            >
              <X aria-hidden className="size-5" />
            </button>
          </div>

          <div className="overflow-y-auto px-5 py-4">
            {loading || !detail ? (
              <div role="status" className="flex flex-col gap-3">
                <span className="sr-only">Loading…</span>
                <div className="h-6 w-3/4 animate-pulse rounded bg-sunken" />
                <div className="h-4 w-full animate-pulse rounded bg-sunken" />
                <div className="h-20 w-full animate-pulse rounded-xl bg-sunken" />
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                  <span className="font-semibold">{detail.category}</span>
                  <Status status={detail.status} />
                </div>
                <h2 id="suggestion-title" className="mt-2 text-xl font-extrabold leading-tight">
                  {detail.title}
                </h2>
                <p className="mt-1 text-xs text-ink-subtle">
                  {detail.author ?? "A former member"} · asked {detail.askedAgo}
                </p>
                {detail.body && <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed">{detail.body}</p>}

                <h3 className="mb-2 mt-5 text-sm font-bold">
                  {detail.replies.length === 0 ? "No replies yet" : "What neighbours said"}
                </h3>
                <ul className="flex flex-col gap-2">
                  {detail.replies.map((reply) => (
                    <li
                      key={reply.id}
                      className={cn(
                        "rounded-xl p-3 text-sm",
                        reply.isSolution ? "bg-marigold-50 ring-1 ring-marigold-200" : "bg-paper",
                      )}
                    >
                      <p className="flex flex-wrap items-center gap-2 font-semibold">
                        {reply.author ?? "Former member"}
                        {reply.isSolution && (
                          <span className="inline-flex items-center gap-1 text-xs text-marigold-800">
                            <CheckCircle2 aria-hidden className="size-3.5" />
                            What worked
                          </span>
                        )}
                        {reply.simulated && (
                          <span className="inline-flex items-center gap-1 text-xs text-marigold-800">
                            <FlaskConical aria-hidden className="size-3.5" />
                            Simulated
                          </span>
                        )}
                      </p>
                      <p className="mt-1 text-ink">{reply.body}</p>
                      {reply.outside && <p className="mt-1 text-xs text-ink-muted">Recommends {reply.outside} (not on GRPLY)</p>}
                      {reply.helpful > 0 && (
                        <p className="mt-1 inline-flex items-center gap-1 text-xs text-ink-muted">
                          <ThumbsUp aria-hidden className="size-3.5" />
                          {reply.helpful} found this helpful
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>

          <div className="flex flex-col gap-2 border-t border-line bg-paper px-5 py-4 sm:flex-row-reverse">
            <Button
              disabled={!detail || leaving}
              loading={leaving}
              className="sm:flex-1"
              icon={<CheckCircle2 aria-hidden className="size-4" />}
              onClick={() => detail && solvedIt(detail)}
            >
              This solved it
            </Button>
            <Button variant="secondary" className="sm:flex-1" onClick={() => continueAsking(detail)}>
              Still need help, continue
              <ArrowRight aria-hidden className="size-4" />
            </Button>
          </div>
        </div>
      </dialog>
    </section>
  );
}

function Status({ status }: { status: "open" | "solved" }) {
  return status === "solved" ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-marigold-100 px-2 py-0.5 text-[11px] font-semibold text-marigold-800">
      <CheckCircle2 aria-hidden className="size-3" />
      Solved
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-primary-50 px-2 py-0.5 text-[11px] font-semibold text-primary-700">
      <CircleDot aria-hidden className="size-3" />
      Open
    </span>
  );
}
