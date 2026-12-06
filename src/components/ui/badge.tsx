import {
  Building2,
  Check,
  CircleDot,
  HandHeart,
  Heart,
  ThumbsUp,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Marks example content. Every sample person, request and community must
 * carry it so nobody mistakes demo data for real activity.
 */
export function SampleBadge({ className }: { className?: string }) {
  return (
    <span
      title="Example content, not a real person or post"
      className={cn(
        "inline-flex h-5 shrink-0 items-center rounded-full border border-dashed border-marigold-500 bg-marigold-50 px-2",
        "text-[11px] font-semibold uppercase tracking-wide text-marigold-800",
        className,
      )}
    >
      Sample
    </span>
  );
}

export function CommunityBadge({ name, className }: { name: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 max-w-full items-center gap-1.5 rounded-full bg-sunken px-2.5 text-xs font-medium text-ink-muted",
        className,
      )}
    >
      <Building2 aria-hidden className="size-3.5 shrink-0" />
      <span className="truncate">{name}</span>
    </span>
  );
}

/**
 * Why you might trust or relate to someone. Each type says what kind of
 * signal it is: a fact (shared community, interest, helped), or an opinion
 * (recommended by). Never a score, never "verified".
 */
export type ContextType = "community" | "interest" | "recommended" | "helped";

const contextIcons: Record<ContextType, LucideIcon> = {
  community: Users,
  interest: Heart,
  recommended: ThumbsUp,
  helped: HandHeart,
};

export function ContextChip({ type, children }: { type: ContextType; children: ReactNode }) {
  const Icon = contextIcons[type];
  return (
    <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-primary-50 px-2.5 text-xs font-medium text-primary-800">
      <Icon aria-hidden className="size-3.5 shrink-0" />
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: "open" | "solved" }) {
  if (status === "solved") {
    return (
      <span className="inline-flex h-6 items-center gap-1 rounded-full bg-marigold-100 px-2.5 text-xs font-semibold text-marigold-800">
        <Check aria-hidden className="size-3.5" strokeWidth={3} />
        Solved
      </span>
    );
  }
  return (
    <span className="inline-flex h-6 items-center gap-1 rounded-full bg-primary-50 px-2.5 text-xs font-semibold text-primary-700">
      <CircleDot aria-hidden className="size-3.5" />
      Open
    </span>
  );
}
