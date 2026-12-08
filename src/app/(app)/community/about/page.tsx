import type { Metadata } from "next";
import { Globe2, Lock } from "lucide-react";
import Link from "next/link";
import QRCode from "qrcode";
import { Suspense } from "react";
import { CommunityTop } from "@/components/community/community-top";
import { DiscoverySettings } from "@/components/community/discovery-settings";
import { InviteCard } from "@/components/community/invite-card";
import { NoCommunity, SignedOut } from "@/components/community/no-community";
import { Skeleton } from "@/components/ui/skeleton";
import { countMembers } from "@/lib/data/people";
import { getViewer } from "@/lib/data/viewer";

export const metadata: Metadata = { title: "About this community" };

const kindLabels: Record<string, string> = {
  residential: "Residential society",
  interest: "Interest group",
  marketplace: "Buy & sell community",
  professional: "Professional network",
};

export default function AboutPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-3xl" />}>
      <About />
    </Suspense>
  );
}

async function About() {
  const viewer = await getViewer();
  if (!viewer) return <SignedOut />;
  if (!viewer.current) return <NoCommunity />;

  const community = viewer.current;
  const memberCount = await countMembers(community.id);
  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
  const inviteUrl = `${site}/j/${community.inviteCode}`;
  const qrSvg = await QRCode.toString(inviteUrl, { type: "svg", margin: 1, color: { dark: "#1b1a17", light: "#ffffff" } });

  return (
    <>
      <CommunityTop community={community} memberCount={memberCount} active="about" />
      <div className="flex flex-col gap-6">
        <section>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary-700">
            {kindLabels[community.kind] ?? "Community"} · {community.city}
          </p>
          {community.description && (
            <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">{community.description}</p>
          )}
        </section>

        <InviteCard
          communityName={community.name}
          inviteUrl={inviteUrl}
          inviteCode={community.inviteCode}
          qrSvg={qrSvg}
          isSample={community.isSample}
        />

        {community.role === "admin" && (
          <DiscoverySettings
            communityName={community.name}
            initial={{ discovery: community.discoveryPolicy === "opted_in", showName: community.allowNameExternal }}
          />
        )}

        <section className="rounded-3xl border border-line bg-surface p-5 sm:p-6">
          <h2 className="text-lg font-bold">Privacy in this community</h2>
          <ul className="mt-3 flex flex-col gap-3 text-[15px] text-ink-muted">
            <li className="flex gap-3">
              <Lock aria-hidden className="mt-0.5 size-5 shrink-0 text-primary-600" />
              Requests, replies and profiles here are visible to members only. A shared link doesn&apos;t
              reveal them to anyone else.
            </li>
            <li className="flex gap-3">
              <Lock aria-hidden className="mt-0.5 size-5 shrink-0 text-primary-600" />
              Phone numbers and email addresses can&apos;t be posted in requests or replies.
            </li>
            <li className="flex gap-3">
              <Globe2 aria-hidden className="mt-0.5 size-5 shrink-0 text-primary-600" />
              {community.discoveryPolicy === "opted_in"
                ? "Members who choose to can be found by people in other communities that also take part: first name, photo and what they offer only."
                : "Discovery beyond this community is off. Nobody outside can find members."}
            </li>
          </ul>
          <p className="mt-4 text-sm">
            <Link href="/community/pulse" className="font-semibold text-primary-700 hover:underline">
              See what neighbours ask for most in the Demand Pulse
            </Link>
          </p>
        </section>
      </div>
    </>
  );
}
