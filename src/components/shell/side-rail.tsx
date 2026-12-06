"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { cn } from "@/lib/utils";
import { isActive, navItems } from "./nav-items";

/**
 * Tablet/desktop navigation. Compact (icons + small labels) from md,
 * full width with labels from lg. `previewActive` renders it statically.
 */
export function SideRail({ previewActive, className }: { previewActive?: string; className?: string }) {
  const pathname = usePathname();
  const current = previewActive ?? pathname;
  const ask = navItems.find((item) => item.primary)!;
  const AskIcon = ask.icon;
  const askActive = isActive(current, ask.href);

  return (
    <nav
      aria-label={previewActive ? "Navigation preview" : "Main"}
      className={cn(
        "flex w-[88px] flex-col border-r border-line bg-paper px-3 py-6 lg:w-64 lg:px-4",
        previewActive ? "relative h-[460px]" : "fixed inset-y-0 left-0 z-40",
        className,
      )}
    >
      <Link href="/home" className="mb-8 flex justify-center rounded-xl lg:justify-start lg:px-2">
        <Logo className="lg:hidden" compact />
        <Logo className="hidden lg:inline-flex" />
      </Link>

      <Link
        href={ask.href}
        aria-current={askActive ? "page" : undefined}
        className={cn(
          "mx-auto mb-6 grid size-14 place-items-center rounded-2xl bg-primary-600 text-white shadow-lift",
          "transition-[background-color,transform] duration-150 hover:bg-primary-700 active:scale-[0.98]",
          "lg:mx-0 lg:flex lg:h-12 lg:w-full lg:items-center lg:justify-center lg:gap-2 lg:rounded-full lg:font-semibold",
          askActive && "bg-primary-700",
        )}
      >
        <AskIcon aria-hidden className="size-6 lg:size-5" strokeWidth={2.5} />
        <span className="sr-only lg:not-sr-only">Ask your community</span>
      </Link>

      <ul className="flex flex-col gap-1">
        {navItems
          .filter((item) => !item.primary)
          .map(({ href, label, icon: Icon }) => {
            const active = isActive(current, href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex flex-col items-center gap-1 rounded-xl px-2 py-2.5 text-[11px] font-medium transition-colors duration-150",
                    "lg:flex-row lg:gap-3 lg:px-3 lg:text-[15px]",
                    active
                      ? "bg-primary-50 font-semibold text-primary-800"
                      : "text-ink-muted hover:bg-sunken hover:text-ink",
                  )}
                >
                  <Icon aria-hidden className="size-[22px] shrink-0" strokeWidth={active ? 2.4 : 1.9} />
                  {label}
                </Link>
              </li>
            );
          })}
      </ul>
    </nav>
  );
}
