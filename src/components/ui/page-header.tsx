import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function PageHeader({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("mb-6 flex items-start justify-between gap-4", className)}>
      <div className="min-w-0">
        <h1 className="text-2xl font-extrabold tracking-tight text-ink md:text-3xl">{title}</h1>
        {description && <p className="mt-1.5 text-[15px] text-ink-muted">{description}</p>}
      </div>
      {action}
    </header>
  );
}

/** Honest marker for sections that are planned but not built yet. */
export function ComingNext({ children }: { children: ReactNode }) {
  return (
    <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-sunken px-3 py-1.5 text-xs font-medium text-ink-muted">
      <span aria-hidden className="size-1.5 rounded-full bg-marigold-500" />
      {children}
    </p>
  );
}
