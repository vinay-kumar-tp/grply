import { CheckCircle2, HandHeart, MapPin, ThumbsUp, UserRound } from "lucide-react";
import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { SampleBadge } from "@/components/ui/badge";
import type { RequestReply } from "@/lib/data/requests";
import { cn } from "@/lib/utils";

const kindBadges = {
  recommend: { label: "Recommendation", icon: UserRound },
  offer: { label: "Offering to help", icon: HandHeart },
} as const;

function helpfulText(names: string[], count: number) {
  if (count === 0) return null;
  const first = names.slice(0, 2).map((n) => n.split(" ")[0]);
  const others = count - first.length;
  if (others <= 0) return `${first.join(" and ")} found this helpful`;
  return `${first.join(", ")} and ${others} ${others === 1 ? "other" : "others"} found this helpful`;
}

export function ReplyCard({
  reply,
  isSolution,
  askerFirstName,
  showSampleBadge,
  postedAgo,
}: {
  reply: RequestReply;
  isSolution: boolean;
  askerFirstName: string;
  showSampleBadge: boolean;
  postedAgo: string;
}) {
  const author = reply.author;
  const badge = reply.kind === "answer" ? null : kindBadges[reply.kind];
  const helped = helpfulText(reply.helpful.names, reply.helpful.count);

  return (
    <article
      id={`reply-${reply.id}`}
      className={cn(
        "scroll-mt-24 rounded-2xl border bg-surface p-4 sm:p-5",
        isSolution ? "border-marigold-300 ring-1 ring-marigold-200" : "border-line",
      )}
    >
      {isSolution && (
        <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-marigold-100 px-2.5 py-1 text-xs font-bold text-marigold-800">
          <CheckCircle2 aria-hidden className="size-3.5" />
          Helped {askerFirstName}
        </p>
      )}

      <header className="flex items-start gap-3">
        {author ? (
          <Link href={`/p/${author.id}`} className="shrink-0 rounded-full">
            <Avatar name={author.name} src={author.avatarUrl} size="md" />
          </Link>
        ) : (
          <Avatar name="Former member" size="md" />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {author ? (
              <Link href={`/p/${author.id}`} className="font-semibold text-ink hover:underline">
                {author.name}
              </Link>
            ) : (
              <span className="font-semibold text-ink-muted">Former member</span>
            )}
            {showSampleBadge && <SampleBadge />}
            {badge && (
              <span className="inline-flex items-center gap-1 rounded-full bg-primary-50 px-2 py-0.5 text-[11px] font-semibold text-primary-800">
                <badge.icon aria-hidden className="size-3" />
                {badge.label}
              </span>
            )}
          </div>
          {author?.headline && <p className="truncate text-sm text-ink-muted">{author.headline}</p>}
          <p className="text-xs text-ink-subtle">
            {postedAgo}
            {reply.editedAt && " · edited"}
          </p>
        </div>
      </header>

      <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-ink">{reply.body}</p>

      {reply.outside && (
        <div className="mt-3 flex items-start gap-3 rounded-xl bg-paper px-4 py-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-50 text-primary-600">
            <UserRound aria-hidden className="size-5" />
          </span>
          <div className="min-w-0 text-sm">
            <p className="font-semibold text-ink">
              {reply.outside.name}
              {reply.outside.trade && <span className="font-normal text-ink-muted"> · {reply.outside.trade}</span>}
            </p>
            {reply.outside.area && (
              <p className="mt-0.5 inline-flex items-center gap-1 text-ink-muted">
                <MapPin aria-hidden className="size-3.5" />
                {reply.outside.area}
              </p>
            )}
            <p className="mt-1 text-xs text-ink-subtle">
              Not on GRPLY. Ask {author?.name.split(" ")[0] ?? "the recommender"} how to reach them.
            </p>
          </div>
        </div>
      )}

      {reply.recommendedMember && (
        <Link
          href={`/p/${reply.recommendedMember.id}`}
          className="mt-3 flex items-center gap-3 rounded-xl bg-paper px-4 py-3 text-sm hover:bg-sunken"
        >
          <Avatar name={reply.recommendedMember.name} size="sm" />
          <span className="min-w-0">
            <span className="block font-semibold text-ink">{reply.recommendedMember.name}</span>
            {reply.recommendedMember.headline && (
              <span className="block truncate text-ink-muted">{reply.recommendedMember.headline}</span>
            )}
          </span>
        </Link>
      )}

      {helped && (
        <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-ink-muted">
          <ThumbsUp aria-hidden className="size-4 text-primary-600" />
          <span>
            <span className="font-semibold text-ink">{reply.helpful.count}</span> · {helped}
          </span>
        </p>
      )}
    </article>
  );
}
