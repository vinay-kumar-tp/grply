import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Logo } from "@/components/brand/logo";
import { BottomNav, BottomNavView } from "./bottom-nav";
import { SideRail, SideRailView } from "./side-rail";
import { CommunitySwitcher, GuestBanner } from "./viewer-bar";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-surface focus:px-4 focus:py-2 focus:font-semibold focus:shadow-soft"
      >
        Skip to content
      </a>

      {/* The navs highlight the current tab from the URL, which streams in. */}
      <Suspense fallback={<SideRailView current="" className="hidden md:flex" />}>
        <SideRail
          className="hidden md:flex"
          communitySlot={
            <Suspense fallback={null}>
              <CommunitySwitcher align="left" />
            </Suspense>
          }
        />
      </Suspense>

      <div className="md:pl-[88px] lg:pl-64">
        <Suspense fallback={null}>
          <GuestBanner />
        </Suspense>

        <header className="sticky top-0 z-30 border-b border-line/70 bg-paper/90 px-4 pt-[env(safe-area-inset-top)] backdrop-blur-md md:hidden">
          <div className="flex h-14 items-center justify-between gap-3">
            <Link href="/home" className="rounded-xl">
              <Logo />
            </Link>
            <Suspense fallback={null}>
              <CommunitySwitcher align="right" />
            </Suspense>
          </div>
        </header>

        <main id="main" className="mx-auto w-full max-w-2xl px-4 pb-32 pt-6 md:px-8 md:pb-16 md:pt-12">
          {children}
        </main>
      </div>

      <Suspense fallback={<BottomNavView current="" className="md:hidden" />}>
        <BottomNav className="md:hidden" />
      </Suspense>
    </div>
  );
}
