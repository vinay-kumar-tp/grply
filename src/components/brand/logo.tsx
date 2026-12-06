import { cn } from "@/lib/utils";

/**
 * The mark: two neighbours (overlapping rings) and the spark where they
 * meet (marigold dot). Same artwork as src/app/icon.svg.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-8 shrink-0", className)}>
      <rect width="32" height="32" rx="9" fill="#13666b" />
      <circle cx="12.6" cy="16" r="5.8" fill="none" stroke="#fff" strokeWidth="2.4" />
      <circle cx="19.4" cy="16" r="5.8" fill="none" stroke="#fff" strokeWidth="2.4" />
      <circle cx="16" cy="16" r="2.1" fill="#fbc04f" />
    </svg>
  );
}

export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark />
      {!compact && (
        <span className="font-display text-xl font-extrabold tracking-tight text-ink">grply</span>
      )}
      <span className="sr-only">GRPLY</span>
    </span>
  );
}
