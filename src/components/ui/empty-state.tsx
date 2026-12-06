import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type EmptyStateProps = {
  icon: LucideIcon;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  tone?: "default" | "danger";
  className?: string;
};

export function EmptyState({ icon: Icon, title, children, action, tone = "default", className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center rounded-2xl border border-dashed border-line-strong px-6 py-12 text-center",
        className,
      )}
    >
      <span
        className={cn(
          "mb-4 grid size-14 place-items-center rounded-full",
          tone === "danger" ? "bg-danger-50 text-danger-600" : "bg-primary-50 text-primary-600",
        )}
      >
        <Icon aria-hidden className="size-7" strokeWidth={1.75} />
      </span>
      <h2 className="text-lg font-bold text-ink">{title}</h2>
      {children && <div className="mt-2 max-w-sm text-[15px] leading-relaxed text-ink-muted">{children}</div>}
      {action && <div className="mt-6 flex flex-wrap justify-center gap-3">{action}</div>}
    </div>
  );
}
