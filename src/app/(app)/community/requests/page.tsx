import type { Metadata } from "next";
import { AlertTriangle, BadgeCheck, Check, Globe2, HelpCircle, Inbox, ListChecks, X } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { reviewJoinRequest } from "@/app/actions/membership";
import { NoCommunity, SignedOut } from "@/components/community/no-community";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getViewer } from "@/lib/data/viewer";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Join requests" };

export default function RequestsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-3xl" />}>
      <Requests />
    </Suspense>
  );
}

async function Requests() {
  const viewer = await getViewer();
  if (!viewer) return <SignedOut />;
  if (!viewer.current) return <NoCommunity />;
  const community = viewer.current;
  if (community.role !== "admin" || community.isSample) {
    return (
      <EmptyState icon={Inbox} title="Admins only">
        <p>Only a community admin can review join requests.</p>
      </EmptyState>
    );
  }

  const supabase = await createClient();
  const { data } = await supabase.rpc("list_join_requests", { p_community: community.id });
  const all = data ?? [];
  const pending = all.filter((r) => r.status === "pending");
  const decided = all.filter((r) => r.status !== "pending");
  const { data: summary } = await supabase.rpc("community_roster_summary", { p_community: community.id });
  const rosterCount = summary?.[0]?.entry_count ?? 0;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <PageHeader
        title="Join requests"
        description={`People asking to join ${community.name}. Nobody gets in until you accept.`}
        action={
          <Link href="/community/roster" className="inline-flex items-center gap-1.5 rounded-full bg-primary-50 px-3.5 py-2 text-sm font-semibold text-primary-800 hover:bg-primary-100">
            <ListChecks aria-hidden className="size-4" />
            Member list
          </Link>
        }
        className="mb-0"
      />

      {rosterCount === 0 && (
        <p className="flex items-start gap-3 rounded-2xl bg-marigold-50 px-4 py-3 text-sm text-ink">
          <HelpCircle aria-hidden className="mt-0.5 size-5 shrink-0 text-marigold-500" />
          <span>
            Upload your members&apos; names and numbers and GRPLY will tell you which requests are on your list.{" "}
            <Link href="/community/roster" className="font-semibold text-primary-700 hover:underline">
              Add member list
            </Link>
          </span>
        </p>
      )}

      {pending.length === 0 ? (
        <EmptyState icon={Inbox} title="No requests waiting">
          <p>When someone uses your invite link or code, their request shows up here.</p>
        </EmptyState>
      ) : (
        <ul className="flex flex-col gap-4">
          {pending.map((r) => (
            <li key={r.request_id} className="rounded-3xl border border-line bg-surface p-5 shadow-soft">
              <div className="flex items-start gap-3">
                <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-primary-100 font-bold text-primary-700">
                  {(r.display_name || "?")[0]}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-lg font-bold">{r.display_name}</p>
                  <p className="text-sm text-ink-muted">
                    {r.phone_hint}
                    {r.headline ? ` · ${r.headline}` : ""}
                  </p>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {r.roster_match ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-success-50 px-3 py-1 text-xs font-semibold text-success-700">
                    <BadgeCheck aria-hidden className="size-4" />
                    On your list{r.roster_name ? `: ${r.roster_name}` : ""}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-sunken px-3 py-1 text-xs font-semibold text-ink-muted">
                    <HelpCircle aria-hidden className="size-4" />
                    Not on your list
                  </span>
                )}
                {r.roster_already_claimed && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-danger-50 px-3 py-1 text-xs font-semibold text-danger-700">
                    <AlertTriangle aria-hidden className="size-4" />
                    This number is already a member
                  </span>
                )}
                {r.via_discovery && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-50 px-3 py-1 text-xs font-semibold text-primary-800">
                    <Globe2 aria-hidden className="size-4" />
                    From another community via Across GRPLY{r.via_community_name ? `: ${r.via_community_name}` : ""}
                  </span>
                )}
              </div>

              {r.note && <p className="mt-3 rounded-xl bg-sunken px-3 py-2 text-[15px]">&ldquo;{r.note}&rdquo;</p>}

              <form action={reviewJoinRequest} className="mt-4 flex gap-3">
                <input type="hidden" name="requestId" value={r.request_id} />
                <Button type="submit" name="decision" value="approve" className="flex-1" icon={<Check aria-hidden className="size-5" />}>
                  Accept
                </Button>
                <Button type="submit" name="decision" value="reject" variant="secondary" className="flex-1" icon={<X aria-hidden className="size-5" />}>
                  Reject
                </Button>
              </form>
            </li>
          ))}
        </ul>
      )}

      <p className="text-sm text-ink-muted">
        The number is typed by the person and isn&apos;t verified. &ldquo;On your list&rdquo; means it matches a number you
        uploaded, so it&apos;s a good sign, not proof. Use your judgement.
      </p>

      {decided.length > 0 && (
        <section aria-labelledby="decided">
          <h2 id="decided" className="mb-2 text-sm font-semibold uppercase tracking-wider text-ink-muted">
            Recently handled
          </h2>
          <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
            {decided.slice(0, 20).map((r) => (
              <li key={r.request_id} className="flex items-center justify-between gap-3 px-4 py-3 text-[15px]">
                <span className="truncate font-medium">{r.display_name}</span>
                <span className={r.status === "approved" ? "text-success-700" : "text-ink-muted"}>
                  {r.status === "approved" ? "Accepted" : r.status === "rejected" ? "Rejected" : "Cancelled"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
