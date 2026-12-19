import type { Metadata } from "next";
import { FlaskConical, LogIn } from "lucide-react";
import { Suspense } from "react";
import { startGuestCommunityDemo } from "@/app/actions/membership";
import { CreateCommunityForm } from "@/components/community/create-community-form";
import { SignedOut } from "@/components/community/no-community";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getViewer } from "@/lib/data/viewer";

export const metadata: Metadata = { title: "Create a community" };

export default function NewCommunityPage({ searchParams }: PageProps<"/community/new">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-3xl" />}>
      <NewCommunity searchParams={searchParams} />
    </Suspense>
  );
}

async function NewCommunity({ searchParams }: { searchParams: PageProps<"/community/new">["searchParams"] }) {
  const viewer = await getViewer();
  const demoEnabled = process.env.GRPLY_PRIVATE_DEMO === "true";
  if (!viewer && demoEnabled) {
    const params = await searchParams;
    return (
      <EmptyState icon={FlaskConical} title="Create a demo community" action={
        <form action={startGuestCommunityDemo}>
          <Button type="submit" size="lg">Continue as a guest</Button>
        </form>
      }>
        <p>No sign-in code is needed. Your demo community is private to your guest account.</p>
        {params.error === "guest" && <p role="alert">We couldn&apos;t start your guest session. Please try again.</p>}
        {params.error === "not-configured" && <p role="alert">The demo database isn&apos;t connected on this copy of GRPLY.</p>}
      </EmptyState>
    );
  }
  if (!viewer) return <SignedOut />;
  if (!viewer.isGuest && demoEnabled) {
    return (
      <EmptyState icon={LogIn} title="Sign out to start a private guest demo" action={
        <form action="/auth/sign-out" method="post">
          <Button type="submit" size="lg">Sign out</Button>
        </form>
      }>
        <p>You&apos;re currently using an account. Sign out first to create a separate guest demo community.</p>
      </EmptyState>
    );
  }
  if (viewer.isGuest && !demoEnabled) {
    return (
      <EmptyState icon={LogIn} title="Sign in to create a community" action={<ButtonLink href="/sign-in">Sign in</ButtonLink>}>
        <p>Guests can explore the demo, but creating a community needs a real account.</p>
      </EmptyState>
    );
  }
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title={viewer.isGuest ? "Create a demo community" : "Create a community"} description={viewer.isGuest ? "Try setting up your own private sample community." : "You'll be its admin. Then share the link and approve who joins."} />
      <CreateCommunityForm isPrivateDemo={viewer.isGuest} />
    </div>
  );
}
