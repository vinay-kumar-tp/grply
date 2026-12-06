import type { Metadata } from "next";
import { CheckCircle2, Globe2, Lock, LogOut, Pencil, PlugZap, Search } from "lucide-react";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { exitDemo } from "@/app/actions/community";
import { NoCommunity, SignedOut } from "@/components/community/no-community";
import { ProfileView } from "@/components/people/profile-view";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getOwnProfileDetails } from "@/lib/data/people";
import { getHelpedCount } from "@/lib/data/requests";
import { getViewer } from "@/lib/data/viewer";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "Me" };

export default function MePage({ searchParams }: PageProps<"/me">) {
  return (
    <>
      <PageHeader title="Me" description="This is how neighbours see you." />
      <Suspense fallback={<MeSkeleton />}>
        <Me searchParams={searchParams} />
      </Suspense>
    </>
  );
}

const contactLabels = { whatsapp: "WhatsApp", phone: "Phone", email: "Email" } as const;

async function Me({ searchParams }: { searchParams: PageProps<"/me">["searchParams"] }) {
  if (!isSupabaseConfigured()) {
    return (
      <EmptyState icon={PlugZap} title="Sign-in isn't connected yet">
        <p>Add the Supabase keys from .env.example to .env.local.</p>
      </EmptyState>
    );
  }

  const viewer = await getViewer();
  if (!viewer) return <SignedOut />;
  if (!viewer.current) return <NoCommunity />;
  if (!viewer.profile.onboarded) redirect("/onboarding");

  const saved = (await searchParams).saved === "1";
  const [{ offerings, contact }, helped] = await Promise.all([getOwnProfileDetails(viewer), getHelpedCount(viewer.id)]);

  return (
    <div className="flex flex-col gap-6">
      {saved && (
        <p role="status" className="animate-fade-up flex items-center gap-2 rounded-2xl bg-success-50 px-4 py-3 text-sm font-semibold text-success-700">
          <CheckCircle2 aria-hidden className="size-5" />
          Profile saved
        </p>
      )}

      <ProfileView
        showVisibility
        context={helped > 0 ? [{ type: "helped", label: `Helped ${helped} ${helped === 1 ? "neighbour" : "neighbours"}` }] : []}
        person={{
          id: viewer.id,
          name: viewer.profile.name,
          avatarUrl: viewer.profile.avatarUrl,
          headline: viewer.profile.headline,
          locality: viewer.profile.locality,
          bio: viewer.profile.bio,
          role: viewer.current.role,
          isSample: false,
          offerings,
        }}
        footer={
          <ButtonLink href="/me/edit" variant="secondary" icon={<Pencil aria-hidden className="size-4" />}>
            Edit profile
          </ButtonLink>
        }
      />

      <section className="rounded-3xl border border-line bg-surface p-5 sm:p-6">
        <h2 className="text-lg font-bold">Your privacy</h2>
        <ul className="mt-3 flex flex-col gap-3 text-[15px] text-ink-muted">
          <li className="flex gap-3">
            <Lock aria-hidden className="mt-0.5 size-5 shrink-0 text-primary-600" />
            <span>
              {contact ? (
                <>
                  Your {contactLabels[contact.method]} is saved and stays hidden until you accept a connection.
                </>
              ) : (
                "You haven't added a contact method. Nobody can see one."
              )}
            </span>
          </li>
          <li className="flex gap-3">
            <Search aria-hidden className="mt-0.5 size-5 shrink-0 text-primary-600" />
            <span>
              {viewer.profile.discoverable
                ? `Members of ${viewer.current.name} can find you in people search, by name or by what you offer.`
                : "You're hidden from people search and the member list. Your posts still show your name."}
            </span>
          </li>
          <li className="flex gap-3">
            <Globe2 aria-hidden className="mt-0.5 size-5 shrink-0 text-primary-600" />
            <span>
              {!viewer.profile.discoverable
                ? "Nobody outside your communities can find you either."
                : viewer.current.discoverable
                ? viewer.current.discoveryPolicy === "opted_in"
                  ? "People in other communities can find what you offer (first name, photo and offerings only)."
                  : `You've allowed discovery beyond ${viewer.current.name}, but its admin hasn't turned it on, so nobody outside can find you yet.`
                : `Only members of ${viewer.current.name} can find you.`}
            </span>
          </li>
        </ul>
      </section>

      {viewer.isGuest ? (
        <form action={exitDemo}>
          <Button type="submit" variant="ghost" icon={<LogOut aria-hidden className="size-4" />}>
            Exit the demo
          </Button>
        </form>
      ) : (
        <form action="/auth/sign-out" method="post" className="flex items-center gap-3">
          <Button type="submit" variant="ghost" icon={<LogOut aria-hidden className="size-4" />}>
            Sign out
          </Button>
          {viewer.email && <span className="truncate text-sm text-ink-subtle">{viewer.email}</span>}
        </form>
      )}
    </div>
  );
}

function MeSkeleton() {
  return (
    <div role="status" className="rounded-3xl border border-line bg-surface p-6">
      <span className="sr-only">Loading your profile…</span>
      <Skeleton className="size-20 rounded-full" />
      <Skeleton className="mt-4 h-8 w-1/2" />
      <Skeleton className="mt-2 h-4 w-2/3" />
      <Skeleton className="mt-6 h-20 w-full rounded-2xl" />
    </div>
  );
}
