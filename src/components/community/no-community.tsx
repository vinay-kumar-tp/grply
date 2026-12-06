import { Building2, FlaskConical, LogIn } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { DEMO_INVITE_CODE } from "@/lib/demo";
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
export function NoCommunity() {
  return (
    <div className="flex flex-col gap-6">
      <EmptyState icon={Building2} title="You haven't joined a community yet">
        <p>Open the invite link your society shared on WhatsApp, or enter the invite code below.</p>
      </EmptyState>
      <div className="rounded-3xl border border-line bg-surface p-5 sm:p-6">
        <JoinCodeForm />
      </div>
    </div>
  );
}
