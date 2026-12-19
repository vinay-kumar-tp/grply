import type { Metadata } from "next";
import { LogIn } from "lucide-react";
import { Suspense } from "react";
import { CreateCommunityForm } from "@/components/community/create-community-form";
import { SignedOut } from "@/components/community/no-community";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getViewer } from "@/lib/data/viewer";

export const metadata: Metadata = { title: "Create a community" };

export default function NewCommunityPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-3xl" />}>
      <NewCommunity />
    </Suspense>
  );
}

async function NewCommunity() {
  const viewer = await getViewer();
  if (!viewer) return <SignedOut />;
  if (viewer.isGuest) {
    return (
      <EmptyState icon={LogIn} title="Sign in to create a community" action={<ButtonLink href="/sign-in">Sign in</ButtonLink>}>
        <p>Guests can explore the demo, but creating a community needs a real account.</p>
      </EmptyState>
    );
  }
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Create a community" description="You'll be its admin. Then share the link and approve who joins." />
      <CreateCommunityForm />
    </div>
  );
}
