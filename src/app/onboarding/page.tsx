import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { getCommunityMembers, getOwnProfileDetails } from "@/lib/data/people";
import { getViewer } from "@/lib/data/viewer";
import { OnboardingFlow } from "./onboarding-flow";

export const metadata: Metadata = { title: "Set up your profile" };

export default function OnboardingPage() {
  return (
    <Suspense fallback={<OnboardingSkeleton />}>
      <Onboarding />
    </Suspense>
  );
}

async function Onboarding() {
  const viewer = await getViewer();
  if (!viewer) redirect("/sign-in?next=/onboarding");
  if (!viewer.current) redirect("/community");

  const [details, members] = await Promise.all([
    getOwnProfileDetails(viewer),
    getCommunityMembers(viewer.current, viewer),
  ]);
  const neighbours = members.filter((m) => m.id !== viewer.id);

  return (
    <OnboardingFlow
      community={{
        name: viewer.current.name,
        isSample: viewer.current.isSample,
        allowsDiscovery: viewer.current.discoveryPolicy === "opted_in",
      }}
      neighbours={neighbours.slice(0, 5).map((n) => ({ name: n.name, avatarUrl: n.avatarUrl }))}
      neighbourCount={neighbours.length}
      offeredCount={neighbours.reduce((sum, n) => sum + n.offerings.filter((o) => o.kind !== "interest").length, 0)}
      initial={{
        // Guests start as "Neighbour"; ask them for a real name.
        name: viewer.isGuest && viewer.profile.name === "Neighbour" ? "" : viewer.profile.name,
        headline: viewer.profile.headline ?? "",
        locality: viewer.profile.locality ?? viewer.current.locality ?? "",
        bio: viewer.profile.bio ?? "",
        offerings: details.offerings.map((o) => ({
          kind: o.kind,
          label: o.label,
          categorySlug: o.categorySlug,
          note: o.note ?? "",
          visibility: o.visibility,
        })),
        discoverable: viewer.current.discoverable,
        previewInCommunitySearch: viewer.current.previewInCommunitySearch,
        searchable: viewer.profile.discoverable,
        shareContact: details.contact?.shareWithConnections ?? false,
        promotionsEnabled: true,
        contact: null,
        contactMethod: details.contact?.method ?? "whatsapp",
        contactValue: details.contact?.value ?? "",
      }}
    />
  );
}

function OnboardingSkeleton() {
  return (
    <div role="status" className="mx-auto max-w-xl px-4 py-10">
      <span className="sr-only">Loading…</span>
      <Skeleton className="h-2 w-full rounded-full" />
      <Skeleton className="mt-10 h-9 w-3/4" />
      <Skeleton className="mt-3 h-4 w-2/3" />
      <Skeleton className="mt-10 h-12 w-full rounded-xl" />
      <Skeleton className="mt-5 h-12 w-full rounded-xl" />
    </div>
  );
}
