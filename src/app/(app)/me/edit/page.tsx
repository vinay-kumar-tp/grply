import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getOwnProfileDetails } from "@/lib/data/people";
import { getMemberPromotionPreference } from "@/lib/data/promotions";
import { getViewer } from "@/lib/data/viewer";
import { ProfileEditForm } from "./profile-edit-form";

export const metadata: Metadata = { title: "Edit profile" };

export default function EditProfilePage() {
  return (
    <>
      <PageHeader title="Edit profile" description="What you offer is how the right neighbours find you." />
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-3xl" />}>
        <Editor />
      </Suspense>
    </>
  );
}

async function Editor() {
  const viewer = await getViewer();
  if (!viewer) redirect("/sign-in?next=/me/edit");
  if (!viewer.current) redirect("/community");

  const [details, promotionsEnabled] = await Promise.all([
    getOwnProfileDetails(viewer),
    getMemberPromotionPreference(viewer.id),
  ]);

  return (
    <ProfileEditForm
      communityName={viewer.current.name}
      communityAllowsDiscovery={viewer.current.discoveryPolicy === "opted_in"}
      initial={{
        name: viewer.profile.name,
        headline: viewer.profile.headline ?? "",
        locality: viewer.profile.locality ?? "",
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
        promotionsEnabled,
        contact: null,
        contactMethod: details.contact?.method ?? "whatsapp",
        contactValue: details.contact?.value ?? "",
      }}
    />
  );
}
