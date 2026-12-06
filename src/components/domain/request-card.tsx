import { MessageCircle } from "lucide-react";
import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { SampleBadge, StatusBadge } from "@/components/ui/badge";
import { CategoryLabel, type CategorySlug } from "@/components/domain/category-icon";
import { cn } from "@/lib/utils";

export type RequestCardProps = {
  title: string;
  excerpt?: string;
  category: CategorySlug;
  status: "open" | "solved";
  author: { name: string; avatarUrl?: string | null };
  postedAgo: string;
  replyCount: number;
  isSample?: boolean;
  href?: string;
};

export function RequestCard({
  title,
  excerpt,
  category,
  status,
  author,
  postedAgo,
  replyCount,
  isSample = false,
  href,
}: RequestCardProps) {
  const body = (
    <>
      <div className="flex items-center justify-between gap-3">
        <CategoryLabel slug={category} />
        <div className="flex items-center gap-1.5">
          {isSample && <SampleBadge />}
          <StatusBadge status={status} />
        </div>
      </div>

      <h3 className="mt-2.5 text-[17px] font-bold leading-snug text-ink">{title}</h3>
      {excerpt && <p className="mt-1 line-clamp-2 text-[15px] leading-relaxed text-ink-muted">{excerpt}</p>}

      <div className="mt-4 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Avatar name={author.name} src={author.avatarUrl} size="sm" />
          <p className="truncate text-sm text-ink-muted">
            <span className="font-semibold text-ink">{author.name}</span>
            <span aria-hidden> · </span>
            {postedAgo}
          </p>
        </div>
        <p className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-ink-muted">
          <MessageCircle aria-hidden className="size-4" />
          {replyCount}
          <span className="sr-only">{replyCount === 1 ? "reply" : "replies"}</span>
        </p>
      </div>
    </>
  );

  const frame = "block rounded-2xl border border-line bg-surface p-4";

  if (!href) return <article className={frame}>{body}</article>;

  return (
    <Link
      href={href}
      className={cn(
        frame,
        "transition-[border-color,box-shadow,transform] duration-150 hover:border-line-strong hover:shadow-soft active:scale-[0.995]",
      )}
    >
      {body}
    </Link>
  );
}
