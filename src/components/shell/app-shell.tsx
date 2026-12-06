import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/brand/logo";
import { BottomNav } from "./bottom-nav";
import { SideRail } from "./side-rail";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-surface focus:px-4 focus:py-2 focus:font-semibold focus:shadow-soft"
      >
        Skip to content
      </a>

      <SideRail className="hidden md:flex" />

      <div className="md:pl-[88px] lg:pl-64">
        {/* Mobile top bar. The community switcher will live here (Phase 1). */}
        <header className="sticky top-0 z-30 border-b border-line/70 bg-paper/90 px-4 pt-[env(safe-area-inset-top)] backdrop-blur-md md:hidden">
          <div className="flex h-14 items-center">
            <Link href="/home" className="rounded-xl">
              <Logo />
            </Link>
          </div>
        </header>

        <main id="main" className="mx-auto w-full max-w-2xl px-4 pb-32 pt-6 md:px-8 md:pb-16 md:pt-12">
          {children}
        </main>
      </div>

      <BottomNav className="md:hidden" />
    </div>
  );
}
