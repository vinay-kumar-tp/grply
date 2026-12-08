import { MapPin, Users } from "lucide-react";
import Link from "next/link";
import { SampleBadge } from "@/components/ui/badge";
import type { ViewerCommunity } from "@/lib/data/viewer";
import { cn } from "@/lib/utils";

const tabs = [
  { key: "requests", label: "Requests", href: "/community" },
  { key: "pulse", label: "Pulse", href: "/community/pulse" },
  { key: "members", label: "Members", href: "/community/members" },
  { key: "about", label: "About", href: "/community/about" },
] as const;

export type CommunityTab = (typeof tabs)[number]["key"];

/** Community name, quick facts and the Requests · Pulse · Members · About tabs. */
export function CommunityTop({
  community,
  memberCount,
  active,
}: {
  community: ViewerCommunity;
  memberCount: number;
  active: CommunityTab;
}) {
  return (
    <header className="mb-6">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">{community.name}</h1>
        {community.isSample && <SampleBadge />}
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-muted">
        {community.locality && (
          <span className="inline-flex items-center gap-1.5">
            <MapPin aria-hidden className="size-4" />
            {community.locality}
          </span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <Users aria-hidden className="size-4" />
          {memberCount} {memberCount === 1 ? "member" : "members"}
        </span>
      </div>

      <nav aria-label="Community sections" className="mt-5 border-b border-line">
        <ul className="-mb-px flex gap-6">
          {tabs.map((tab) => (
            <li key={tab.key}>
              <Link
                href={tab.href}
                aria-current={active === tab.key ? "page" : undefined}
                className={cn(
                  "inline-flex h-11 items-center border-b-2 text-[15px] font-semibold transition-colors",
                  active === tab.key
                    ? "border-primary-600 text-primary-800"
                    : "border-transparent text-ink-muted hover:text-ink",
                )}
              >
                {tab.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
