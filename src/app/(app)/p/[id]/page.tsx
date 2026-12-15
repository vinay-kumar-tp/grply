import type { Metadata } from "next";
import { ArrowLeft, Ban, Lightbulb } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { SignedOut } from "@/components/community/no-community";
import { ConnectButton } from "@/components/connections/connect-button";
import { BlockButton, RemoveConnectionButton } from "@/components/connections/request-actions";
import { ReportButton } from "@/components/moderation/report-button";
import { SharedContact } from "@/components/connections/shared-contact";
import { ProfileView } from "@/components/people/profile-view";
import { Skeleton } from "@/components/ui/skeleton";
import { invitesConnection, unavailableText } from "@/lib/connections/rules";
import { getConnectionState, getSharedContact, getWhyConnect } from "@/lib/data/connections";
import { getOwnProfileDetails, getPerson } from "@/lib/data/people";
import { getHelpedCount } from "@/lib/data/requests";
import { getViewer } from "@/lib/data/viewer";
import { shortDate } from "@/lib/format";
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
  const [result, mine, helped, connection] = await Promise.all([
    getPerson(id, viewer),
    getOwnProfileDetails(viewer),
    getHelpedCount(id),
    getConnectionState(viewer, id),
  ]);
  if (!result) notFound();

  const { person, sharedCommunities, discoverable } = result;
  const connected = connection.kind === "connected";
  // Contact only through connection_contacts(), which re-checks the connection.
  // "Why connect?" only when a request can be sent now (state from the
  // viewer's own rows; the database still decides) or they asked you.
  const [contact, reasons] = await Promise.all([
    connected && !person.isSample ? getSharedContact(id) : null,
    invitesConnection(connection, discoverable) ? getWhyConnect(viewer, person) : [],
  ]);
  const context = sharedContext({
    sharedCommunities: sharedCommunities.map((c) => c.name),
    viewerInterests: mine.offerings.filter((o) => o.kind === "interest").map((o) => o.label),
    memberInterests: person.offerings.filter((o) => o.kind === "interest").map((o) => o.label),
    limit: 4,
  });
  // Real solved requests only; simulated demo replies never count.
  if (helped > 0) context.unshift({ type: "helped", label: `Helped ${helped} ${helped === 1 ? "neighbour" : "neighbours"}` });
  const firstName = person.name.split(" ")[0];

  const hint = {
    none: discoverable
      ? `${firstName}'s contact details stay private until they accept, and only if they choose to share them.`
      : `${firstName} isn't taking new connection requests right now.`,
    requested: `Waiting for ${firstName} to answer your request.`,
    incoming: `${firstName} asked to connect with you.`,
    connected: `You and ${firstName} are connected.`,
    cooldown:
      connection.kind === "cooldown"
        ? `${firstName} ended your connection. You can ask to connect again after ${shortDate(connection.until)}.`
        : "",
    wait: unavailableText(connection),
    limited: unavailableText(connection),
    blocked: "",
  }[connection.kind];

  return (
    <>
      <ProfileView
        person={person}
        context={context}
        footer={
          connection.kind === "blocked" ? (
            <p className="flex items-start gap-3 text-sm text-ink-muted">
              <Ban aria-hidden className="mt-0.5 size-5 shrink-0 text-ink-subtle" />
              <span>
                You&apos;ve blocked {firstName}. Neither of you can ask the other to connect, and they can&apos;t see
                any contact you shared.
              </span>
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              {reasons.length > 0 && (
                <section aria-labelledby="why-connect" className="rounded-2xl bg-surface px-4 py-3">
                  <h2 id="why-connect" className="flex items-center gap-1.5 text-sm font-bold text-ink">
                    <Lightbulb aria-hidden className="size-4 text-marigold-600" />
                    Why connect?
                  </h2>
                  <ul className="mt-2 flex flex-col gap-1.5 text-sm text-ink-muted">
                    {reasons.map((reason) => (
                      <li key={reason.requestId}>
                        <Link href={`/r/${reason.requestId}`} className="hover:text-ink hover:underline">
                          {reason.text}
                        </Link>
                        {reason.simulated && <span className="ml-1.5 text-xs text-marigold-800">(simulated demo reply)</span>}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                {(discoverable || connection.kind !== "none") && (
                  <ConnectButton
                    person={{ id: person.id, name: person.name }}
                    state={connection}
                    communityId={sharedCommunities[0]?.id ?? null}
                  />
                )}
                <p className="min-w-0 flex-1 basis-56 text-sm text-ink-muted">{hint}</p>
              </div>
              {connection.kind === "connected" && (
                <SharedContact contact={contact} name={person.name} isSample={person.isSample} />
              )}
            </div>
          )
        }
      />
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {connected && <RemoveConnectionButton userId={person.id} name={person.name} />}
        <BlockButton userId={person.id} name={person.name} blocked={connection.kind === "blocked"} />
        {/* Reporting exists only for signed-up members, about people in a real community you share. */}
        {!viewer.isGuest && !person.isSample && sharedCommunities.some((c) => !c.isSample) && (
          <ReportButton
            type="profile"
            targetId={person.id}
            communityId={sharedCommunities.find((c) => !c.isSample)?.id}
            label={`Report ${firstName}`}
          />
        )}
      </div>
    </>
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
