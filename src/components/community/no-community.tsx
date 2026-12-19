import { Building2, Clock, FlaskConical, LogIn, Plus } from "lucide-react";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { DEMO_INVITE_CODE } from "@/lib/demo";
import { createClient } from "@/lib/supabase/server";
import { JoinCodeForm } from "./join-code-form";

/** Shown inside the app when nobody is signed in. */
export function SignedOut() {
  return (
    <EmptyState
      icon={LogIn}
      title="Sign in to see your community"
      action={
        <>
          <ButtonLink href="/sign-in" size="lg">
            Sign in
          </ButtonLink>
          <ButtonLink
            href={`/j/${DEMO_INVITE_CODE}`}
            variant="secondary"
            size="lg"
            icon={<FlaskConical aria-hidden className="size-5" />}
          >
            Try the demo
          </ButtonLink>
        </>
      }
    >
      <p>Or explore a sample society as a guest. No sign-up needed.</p>
    </EmptyState>
  );
}

/** Signed in, but not part of any community yet. */
export async function NoCommunity() {
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_join_requests");
  const waiting = (data ?? []).filter((r) => r.status === "pending");

  return (
    <div className="flex flex-col gap-6">
      <EmptyState
        icon={Building2}
        title="You haven't joined a community yet"
        action={
          <ButtonLink href="/community/new" variant="secondary" icon={<Plus aria-hidden className="size-5" />}>
            Create a community
          </ButtonLink>
        }
      >
        <p>Open the invite link your society shared on WhatsApp, enter the invite code below, or start your own.</p>
      </EmptyState>
      {waiting.length > 0 && (
        <section aria-label="Requests waiting for approval" className="rounded-3xl border border-line bg-surface p-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Clock aria-hidden className="size-5 text-marigold-500" />
            Waiting for approval
          </h2>
          <ul className="mt-3 flex flex-col gap-2 text-[15px]">
            {waiting.map((r) => (
              <li key={r.request_id} className="flex items-center justify-between gap-3">
                <span className="font-medium">{r.community_name}</span>
                <Link href={`/j/${r.invite_code}`} className="text-sm font-semibold text-primary-700 hover:underline">
                  View
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="rounded-3xl border border-line bg-surface p-5 sm:p-6">
        <JoinCodeForm />
      </div>
    </div>
  );
}
