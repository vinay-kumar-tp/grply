import type { Metadata } from "next";
import { Clock, HandHeart, LinkIcon, Search, Sparkles, Users } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { exitDemo, switchCommunity } from "@/app/actions/community";
import { Logo } from "@/components/brand/logo";
import { CommunityHeader } from "@/components/community/community-header";
import { cancelJoinRequest } from "@/app/actions/membership";
import { JoinCodeForm } from "@/components/community/join-code-form";
import { JoinRequestForm } from "@/components/community/join-request-form";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { getViewer } from "@/lib/data/viewer";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { joinCommunity, startGuestDemo } from "./actions";

export const metadata: Metadata = {
  title: "You're invited",
  description: "Join your community on GRPLY: find neighbours who can help, and keep good recommendations in one place.",
};

const errors: Record<string, string> = {
  invalid: "That invite code isn't valid any more. Ask your community admin for a new link.",
  approval: "This community needs the admin's approval. Send a request instead.",
  "demo-only": "This is a demo community. Explore it as a guest instead.",
  "guest-real": "Guests can only explore the demo. Exit the demo and sign in to join a real community.",
  guest: "We couldn't start the demo just now. Please try again.",
  cleanup: "We couldn't remove your private demo communities, so your session is still active. Please try again.",
  signout: "We couldn't end your session. Please try again. Any private demo communities were already removed.",
  removed: "You can't join this community. Please contact its admin.",
  failed: "Something went wrong while joining. Please try again.",
};

const benefits = [
  { icon: Search, text: "Find neighbours with the skills and services you need" },
  { icon: Users, text: "Meet people who share your interests" },
  { icon: HandHeart, text: "Let neighbours know how you can help" },
];

export default function InvitePage({ params, searchParams }: PageProps<"/j/[code]">) {
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex h-16 max-w-xl items-center px-4">
        <Link href="/" className="rounded-xl">
          <Logo />
        </Link>
      </header>
      <main className="mx-auto max-w-xl px-4 pb-16 pt-4">
        <Suspense fallback={<InviteSkeleton />}>
          <Invite params={params} searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}

async function Invite({
  params,
  searchParams,
}: {
  params: PageProps<"/j/[code]">["params"];
  searchParams: PageProps<"/j/[code]">["searchParams"];
}) {
  const code = (await params).code.toUpperCase();
  const errorKey = (await searchParams).error;
  const error = typeof errorKey === "string" ? errors[errorKey] ?? errors.failed : undefined;

  if (!isSupabaseConfigured()) {
    return (
      <EmptyState icon={LinkIcon} title="Invites aren't connected yet">
        <p>This copy of GRPLY has no backend configured.</p>
      </EmptyState>
    );
  }

  const supabase = await createClient();
  const { data } = await supabase.rpc("preview_community", { p_code: code });
  const community = data?.[0];

  if (!community) {
    return (
      <div className="flex flex-col gap-6">
        <EmptyState icon={LinkIcon} title="This invite link doesn't work">
          <p>It may have been mistyped or replaced. Check the code with whoever shared it.</p>
        </EmptyState>
        <JoinCodeForm />
      </div>
    );
  }

  const viewer = await getViewer();
  const membership = viewer?.communities.find((c) => c.inviteCode === code);
  const first = community.name.split(" ")[0];
  const needsApproval =
    !!viewer && !viewer.isGuest && !membership && !community.is_sample
      ? (await supabase.rpc("invite_join_mode", { p_code: code })).data === "approval"
      : false;
  const myRequest = needsApproval
    ? (await supabase.rpc("my_join_requests")).data?.find((r) => r.invite_code === code && r.status !== "cancelled")
    : undefined;

  return (
    <div className="animate-fade-up">
      <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-surface px-3 py-1.5 text-sm font-medium text-ink-muted shadow-soft">
        <Sparkles aria-hidden className="size-4 text-marigold-500" />
        You&apos;re invited to join
      </p>

      <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
        <div aria-hidden className="h-24 bg-[radial-gradient(circle_at_20%_20%,var(--color-primary-200),transparent_55%),radial-gradient(circle_at_85%_30%,var(--color-marigold-200),transparent_50%)] bg-primary-50" />
        <div className="-mt-8 px-5 pb-6 sm:px-7">
          <span className="grid size-16 place-items-center rounded-2xl bg-primary-600 font-display text-2xl font-extrabold text-white shadow-lift ring-4 ring-surface">
            {first[0]}
          </span>
          <div className="mt-4">
            <CommunityHeader
              name={community.name}
              description={community.description}
              locality={community.locality}
              city={community.city}
              kind={community.kind}
              isSample={community.is_sample}
              memberCount={Number(community.member_count)}
              size="md"
            />
          </div>

          <ul className="mt-6 flex flex-col gap-3">
            {benefits.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-[15px] text-ink">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-50 text-primary-600">
                  <Icon aria-hidden className="size-5" />
                </span>
                {text}
              </li>
            ))}
          </ul>

          {error && (
            <p role="alert" className="mt-6 rounded-xl bg-danger-50 px-4 py-3 text-sm font-medium text-danger-700">
              {error}
            </p>
          )}

          <div className="mt-6">
            {membership ? (
              <div className="flex flex-col gap-3">
                <form action={switchCommunity}>
                  <input type="hidden" name="communityId" value={membership.id} />
                  <p className="mb-3 text-sm text-ink-muted">You&apos;re already a member.</p>
                  <Button type="submit" size="lg" className="w-full">
                    Open {community.name}
                  </Button>
                </form>
                {viewer?.isGuest && community.is_sample && membership.role !== "admin" && (
                  <form action={startGuestDemo}>
                    <input type="hidden" name="code" value={code} />
                    <input type="hidden" name="fresh" value="1" />
                    <Button type="submit" variant="secondary" size="lg" className="w-full">
                      Start over as a new guest
                    </Button>
                  </form>
                )}
              </div>
            ) : community.is_sample ? (
              <form action={startGuestDemo}>
                <input type="hidden" name="code" value={code} />
                <Button type="submit" size="lg" className="w-full">
                  Explore as a guest
                </Button>
                <p className="mt-3 text-center text-sm text-ink-muted">
                  No sign-up needed. You&apos;ll get a temporary guest account and meet sample neighbours.
                  {viewer && !viewer.isGuest && " You'll be signed out of your own account for the demo."}
                </p>
              </form>
            ) : viewer?.isGuest ? (
              <form action={exitDemo}>
                <p className="mb-3 text-sm text-ink-muted">
                  You&apos;re exploring the demo as a guest. Exit it, then sign in to join {community.name}.
                </p>
                <Button type="submit" variant="secondary" size="lg" className="w-full">
                  Exit the demo
                </Button>
              </form>
            ) : needsApproval && myRequest?.status === "pending" ? (
              <form action={cancelJoinRequest} className="flex flex-col gap-3">
                <input type="hidden" name="requestId" value={myRequest.request_id} />
                <p className="flex items-start gap-3 rounded-2xl bg-primary-50 px-4 py-3 text-sm text-primary-800">
                  <Clock aria-hidden className="mt-0.5 size-5 shrink-0" />
                  <span>
                    <strong>Request sent.</strong> The admin of {community.name} will review it. You&apos;ll see this
                    community on your Home once you&apos;re accepted.
                  </span>
                </p>
                <Button type="submit" variant="secondary" size="lg" className="w-full">
                  Cancel request
                </Button>
              </form>
            ) : needsApproval && myRequest?.status === "rejected" ? (
              <div className="flex flex-col gap-4">
                <p role="status" className="rounded-2xl bg-sunken px-4 py-3 text-sm text-ink-muted">
                  The admin didn&apos;t accept your last request. You can ask again after a day.
                </p>
                <JoinRequestForm code={code} communityName={community.name} />
              </div>
            ) : needsApproval ? (
              <JoinRequestForm code={code} communityName={community.name} />
            ) : viewer ? (
              <form action={joinCommunity}>
                <input type="hidden" name="code" value={code} />
                <Button type="submit" size="lg" className="w-full">
                  Join {community.name}
                </Button>
              </form>
            ) : (
              <>
                <ButtonLink href={`/sign-in?next=${encodeURIComponent(`/j/${code}`)}`} size="lg" className="w-full">
                  Sign in to join
                </ButtonLink>
                <p className="mt-3 text-center text-sm text-ink-muted">
                  Takes a few seconds with Google or an email link. Only members see your profile.
                </p>
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

function InviteSkeleton() {
  return (
    <div role="status" className="rounded-3xl border border-line bg-surface p-6">
      <span className="sr-only">Loading invite…</span>
      <Skeleton className="size-16 rounded-2xl" />
      <Skeleton className="mt-5 h-8 w-3/4" />
      <Skeleton className="mt-3 h-4 w-1/2" />
      <Skeleton className="mt-6 h-4 w-full" />
      <Skeleton className="mt-2 h-4 w-5/6" />
      <Skeleton className="mt-8 h-12 w-full rounded-full" />
    </div>
  );
}
