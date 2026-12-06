"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { isActive, navItems } from "./nav-items";

/** Mobile tab bar. `previewActive` renders it statically for the style tile. */
export function BottomNav({ previewActive, className }: { previewActive?: string; className?: string }) {
  const pathname = usePathname();
  const current = previewActive ?? pathname;

  return (
    <nav
      aria-label={previewActive ? "Navigation preview" : "Main"}
      className={cn(
        "border-t border-line bg-surface/92 backdrop-blur-md",
        previewActive ? "relative" : "fixed inset-x-0 bottom-0 z-40 pb-[env(safe-area-inset-bottom)]",
        className,
      )}
    >
      <ul className="mx-auto grid h-16 max-w-md grid-cols-5">
        {navItems.map(({ href, label, icon: Icon, primary }) => {
          const active = isActive(current, href);

          if (primary) {
            return (
              <li key={href} className="flex justify-center">
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className="group flex flex-col items-center gap-0.5"
                >
                  <span
                    className={cn(
                      "-mt-4 grid size-13 place-items-center rounded-full bg-primary-600 text-white shadow-lift ring-4 ring-surface",
                      "transition-transform duration-150 group-active:scale-95",
                      active && "bg-primary-700",
                    )}
                  >
                    <Icon aria-hidden className="size-6" strokeWidth={2.5} />
                  </span>
                  <span className={cn("text-[11px] font-semibold", active ? "text-primary-700" : "text-ink-muted")}>
                    {label}
                  </span>
                </Link>
              </li>
            );
          }

          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group flex h-full flex-col items-center justify-center gap-1 text-[11px] font-medium",
                  active ? "text-primary-700" : "text-ink-subtle hover:text-ink",
                )}
              >
                <span
                  className={cn(
                    "grid h-7 w-14 place-items-center rounded-full transition-colors duration-150",
                    active && "bg-primary-50",
                  )}
                >
                  <Icon aria-hidden className="size-[22px]" strokeWidth={active ? 2.4 : 1.9} />
                </span>
                <span className={cn(active && "font-semibold")}>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
