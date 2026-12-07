import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A filter chip that is a real link, so filters are shareable and work without JavaScript. */
export function FilterLink({ href, active, children }: { href: string; active: boolean; children: ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      scroll={false}
      className={cn(
        "inline-flex h-9 items-center whitespace-nowrap rounded-full border px-3.5 text-sm font-medium transition-colors",
        active ? "border-ink bg-ink text-white" : "border-line-strong bg-surface text-ink hover:bg-sunken",
      )}
    >
      {children}
    </Link>
  );
}

/**
 * Row of filters: scrolling sideways on phones (long lists like topics),
 * wrapping on larger screens. With `wrap`, it wraps on phones too, so a few
 * important choices (like Find's result types) are all visible at once.
 */
export function FilterRow({ label, children, wrap = false }: { label: string; children: ReactNode; wrap?: boolean }) {
  if (wrap) {
    return (
      <nav aria-label={label}>
        <ul className="flex flex-wrap gap-2">{children}</ul>
      </nav>
    );
  }
  return (
    <nav aria-label={label} className="-mx-4 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
      <ul className="flex w-max gap-2 md:w-auto md:flex-wrap">{children}</ul>
    </nav>
  );
}
