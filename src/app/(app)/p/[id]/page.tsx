import type { Metadata } from "next";
import { ArrowLeft, Handshake } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { SignedOut } from "@/components/community/no-community";
import { ProfileView } from "@/components/people/profile-view";
import { Skeleton } from "@/components/ui/skeleton";
import { getOwnProfileDetails, getPerson } from "@/lib/data/people";
import { getHelpedCount } from "@/lib/data/requests";
import { getViewer } from "@/lib/data/viewer";
import { sharedContext } from "@/lib/people/context";

export const metadata: Metadata = { title: "Profile" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function PersonPage({ params }: PageProps<"/p/[id]">) {
  return (
    <>
      <Link
        href="/community"
        className="mb-4 inline-flex items-center gap-1.5 rounded-full text-sm font-semibold text-ink-muted hover:text-ink"
      >
        <ArrowLeft aria-hidden className="size-4" />
        Community
      </Link>
      <Suspense fallback={<ProfileSkeleton />}>
        <Person params={params} />
      </Suspense>
    </>
  );
}

async function Person({ params }: { params: PageProps<"/p/[id]">["params"] }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const viewer = await getViewer();
  if (!viewer) return <SignedOut />;
  if (id === viewer.id) redirect("/me");

  // Row-level security returns nothing unless you share a community (or are connected).
  const [result, mine, helped] = await Promise.all([getPerson(id, viewer), getOwnProfileDetails(viewer), getHelpedCount(id)]);
  if (!result) notFound();

  const { person, sharedCommunities } = result;
  const context = sharedContext({
    sharedCommunities: sharedCommunities.map((c) => c.name),
    viewerInterests: mine.offerings.filter((o) => o.kind === "interest").map((o) => o.label),
    memberInterests: person.offerings.filter((o) => o.kind === "interest").map((o) => o.label),
    limit: 4,
  });
  // Real solved requests only; simulated demo replies never count.
  if (helped > 0) context.unshift({ type: "helped", label: `Helped ${helped} ${helped === 1 ? "neighbour" : "neighbours"}` });
  const firstName = person.name.split(" ")[0];

  return (
    <ProfileView
      person={person}
      context={context}
      footer={
        <div className="flex items-start gap-3">
          <Handshake aria-hidden className="mt-0.5 size-5 shrink-0 text-primary-600" />
          <p className="text-sm text-ink-muted">
            <span className="font-semibold text-ink">Asking {firstName} to connect</span> arrives in Phase 3.
            Their contact details stay private until they accept.
          </p>
        </div>
      }
    />
  );
}

function ProfileSkeleton() {
  return (
    <div role="status" className="rounded-3xl border border-line bg-surface p-6">
      <span className="sr-only">Loading profile…</span>
      <Skeleton className="size-20 rounded-full" />
      <Skeleton className="mt-4 h-8 w-1/2" />
      <Skeleton className="mt-2 h-4 w-2/3" />
      <Skeleton className="mt-6 h-20 w-full rounded-2xl" />
      <Skeleton className="mt-3 h-20 w-full rounded-2xl" />
    </div>
  );
}
