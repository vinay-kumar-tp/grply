import type { Metadata } from "next";
import { Lock } from "lucide-react";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SignedOut } from "@/components/community/no-community";
import { RequestForm } from "@/components/knowledge/request-form";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getRequest } from "@/lib/data/requests";
import { getViewer } from "@/lib/data/viewer";

export const metadata: Metadata = { title: "Edit request" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function EditRequestPage({ params }: PageProps<"/r/[id]/edit">) {
  return (
    <>
      <PageHeader title="Edit your request" description="Changes show as edited. Replies and helpful votes stay as they are." />
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
        <Editor params={params} />
      </Suspense>
    </>
  );
}

async function Editor({ params }: { params: PageProps<"/r/[id]/edit">["params"] }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const viewer = await getViewer();
  if (!viewer) return <SignedOut />;

  // Row-level security: you can only load requests you're allowed to see.
  const request = await getRequest(id);
  if (!request) notFound();

  if (request.author?.id !== viewer.id) {
    return (
      <EmptyState
        icon={Lock}
        title="You can only edit your own requests"
        action={<ButtonLink href={`/r/${id}`}>Back to the request</ButtonLink>}
      >
        <p>If something here needs correcting, reply to let the asker know.</p>
      </EmptyState>
    );
  }

  return (
    <RequestForm
      mode="edit"
      requestId={request.id}
      isGuest={viewer.isGuest}
      currentCommunityId={request.communityId}
      communities={[{ id: request.communityId, name: request.communityName, isSample: request.isSample }]}
      initial={{ title: request.title, body: request.body ?? "", category: request.categorySlug }}
    />
  );
}
