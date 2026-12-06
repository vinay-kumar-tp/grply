import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const tones = {
  success: "bg-success-50 text-success-700",
  info: "bg-primary-50 text-primary-800",
} as const;

/** Inline feedback after an action ("Your request is live", "Request deleted"). */
export function Notice({
  tone = "info",
  icon: Icon,
  children,
}: {
  tone?: keyof typeof tones;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <p role="status" className={cn("animate-fade-up flex items-start gap-3 rounded-2xl px-4 py-3 text-sm", tones[tone])}>
      <Icon aria-hidden className="mt-0.5 size-5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}
