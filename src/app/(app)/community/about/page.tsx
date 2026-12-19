import type { Metadata } from "next";
import { CheckCircle2, ChevronRight, Flag, Globe2, Lock, Megaphone, Plus, UserPlus } from "lucide-react";
import Link from "next/link";
import QRCode from "qrcode";
import { Suspense } from "react";
import { CommunityTop } from "@/components/community/community-top";
import { DiscoverySettings } from "@/components/community/discovery-settings";
import { InviteCard } from "@/components/community/invite-card";
import { NoCommunity, SignedOut } from "@/components/community/no-community";
import { Notice } from "@/components/ui/notice";
import { Skeleton } from "@/components/ui/skeleton";
import { countOpenReported } from "@/lib/data/moderation";
import { countMembers } from "@/lib/data/people";
import { getViewer } from "@/lib/data/viewer";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "About this community" };

const kindLabels: Record<string, string> = {
  residential: "Residential society",
  interest: "Interest group",
  marketplace: "Buy & sell community",
  professional: "Professional network",
};

export default function AboutPage({ searchParams }: PageProps<"/community/about">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-3xl" />}>
      <About searchParams={searchParams} />
    </Suspense>
  );
}

async function About({ searchParams }: { searchParams: PageProps<"/community/about">["searchParams"] }) {
  const viewer = await getViewer();
  if (!viewer) return <SignedOut />;
  if (!viewer.current) return <NoCommunity />;

  const community = viewer.current;
  const isRealAdmin = community.role === "admin" && !community.isSample;
  const isPrivateDemo = viewer.isGuest && community.isSample && community.role === "admin";
  const [memberCount, openReports, pendingJoins] = await Promise.all([
    countMembers(community.id),
    isRealAdmin ? countOpenReported(community.id) : Promise.resolve(0),
    isRealAdmin
      ? createClient().then((s) => s.rpc("count_pending_join_requests", { p_community: community.id })).then((r) => r.data ?? 0)
      : Promise.resolve(0),
  ]);
  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
  const inviteUrl = `${site}/j/${community.inviteCode}`;
  const qrSvg = isPrivateDemo ? null : await QRCode.toString(inviteUrl, { type: "svg", margin: 1, color: { dark: "#1b1a17", light: "#ffffff" } });

  return (
    <>
      <CommunityTop community={community} memberCount={memberCount} active="about" />
      <div className="flex flex-col gap-6">
        {(await searchParams).created === "1" && (
          <Notice tone="success" icon={CheckCircle2}>
            <span className="font-semibold">{isPrivateDemo ? "Demo community created." : "Community created."}</span>
            {" "}{isPrivateDemo ? "You are its only member." : "You are its admin."}
          </Notice>
        )}
        <section>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary-700">
            {kindLabels[community.kind] ?? "Community"} · {community.city}
          </p>
          {community.description && (
            <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">{community.description}</p>
          )}
        </section>

        {qrSvg ? (
          <InviteCard
            communityName={community.name}
            inviteUrl={inviteUrl}
            inviteCode={community.inviteCode}
            qrSvg={qrSvg}
            isSample={community.isSample}
          />
        ) : (
          <p className="rounded-2xl bg-primary-50 px-4 py-3 text-sm text-primary-800">
            This private demo community cannot invite other people or receive discovery requests. Its details are stored
            in the demo database, so use fictional information.
          </p>
        )}

        {isRealAdmin && (
          <Link
            href="/community/requests"
            className="flex items-center gap-4 rounded-3xl border border-line bg-surface p-5 transition-[border-color,box-shadow] hover:border-line-strong hover:shadow-soft sm:p-6"
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary-50 text-primary-600">
              <UserPlus aria-hidden className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-bold">Join requests</span>
              <span className="block text-sm text-ink-muted">
                {pendingJoins > 0
                  ? `${pendingJoins} ${pendingJoins === 1 ? "person is" : "people are"} waiting. Check them against your member list.`
                  : "Accept or reject people who use your invite link. Manage your member list."}
              </span>
            </span>
            <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-subtle" />
          </Link>
        )}

        {isRealAdmin && (
          <Link
            href="/community/reports"
            className="flex items-center gap-4 rounded-3xl border border-line bg-surface p-5 transition-[border-color,box-shadow] hover:border-line-strong hover:shadow-soft sm:p-6"
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary-50 text-primary-600">
              <Flag aria-hidden className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-bold">Reports</span>
              <span className="block text-sm text-ink-muted">
                {openReports > 0
                  ? `${openReports} ${openReports === 1 ? "thing needs" : "things need"} a look. Admins only.`
                  : "Nothing reported right now. Admins only."}
              </span>
            </span>
            <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-subtle" />
          </Link>
        )}

        {community.role === "admin" && !isPrivateDemo && (
          <Link
            href="/community/promotions"
            className="flex items-center gap-4 rounded-3xl border border-line bg-surface p-5 transition-[border-color,box-shadow] hover:border-line-strong hover:shadow-soft sm:p-6"
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary-50 text-primary-600">
              <Megaphone aria-hidden className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-bold">Business promotions</span>
              <span className="block text-sm text-ink-muted">
                Review and approve promotions submitted to {community.name}. Admins only.
              </span>
            </span>
            <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-subtle" />
          </Link>
        )}

        {community.role === "admin" && !isPrivateDemo && (
          <Link
            href="/community/discovery"
            className="flex items-center gap-4 rounded-3xl border border-line bg-surface p-5 transition-[border-color,box-shadow] hover:border-line-strong hover:shadow-soft sm:p-6"
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary-50 text-primary-600">
              <Globe2 aria-hidden className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-bold">Discovery requests</span>
              <span className="block text-sm text-ink-muted">
                Review requests to search in {community.name}. Admins never see matching member identities.
              </span>
            </span>
            <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-subtle" />
          </Link>
        )}

        {community.role === "admin" && !isPrivateDemo && (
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

        {(!viewer.isGuest || process.env.GRPLY_PRIVATE_DEMO === "true") && (
          <Link href="/community/new" className="inline-flex items-center gap-2 self-start text-sm font-semibold text-primary-700 hover:underline">
            <Plus aria-hidden className="size-4" />
            Create another community
          </Link>
        )}
      </div>
    </>
  );
}
