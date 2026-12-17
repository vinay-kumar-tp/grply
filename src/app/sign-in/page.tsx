import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/brand/logo";
import { Skeleton } from "@/components/ui/skeleton";
import { safeNextPath } from "@/lib/auth/safe-redirect";
import { DEMO_INVITE_CODE } from "@/lib/demo";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

const errorMessages: Record<string, string> = {
  google: "Google sign-in didn't work. Please try again, or use an email link.",
  link: "That sign-in link has expired or was already used. Request a new one below.",
  "not-configured": "Sign-in isn't connected yet. Please try again later.",
};

export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <div className="flex min-h-dvh flex-col items-center px-4 py-10 sm:justify-center">
      <div className="w-full max-w-sm">
        <Link href="/" className="mb-10 inline-flex rounded-xl">
          <Logo />
        </Link>
        <h1 className="text-3xl font-extrabold tracking-tight">Sign in to GRPLY</h1>
        <p className="mt-2 text-[15px] text-ink-muted">
          Your neighbours, their skills, and the answers your community already knows.
        </p>

        <div className="mt-8 rounded-2xl border border-line bg-surface p-5 shadow-soft sm:p-6">
          <Suspense fallback={<FormSkeleton />}>
            <SignInPanel searchParams={searchParams} />
          </Suspense>
        </div>

        <p className="mt-6 text-center text-sm text-ink-muted">
          Just looking?{" "}
          <Link href={`/j/${DEMO_INVITE_CODE}`} className="font-semibold text-primary-700 hover:underline">
            Try the demo as a guest
          </Link>
        </p>
        <p className="mt-3 text-center text-xs leading-relaxed text-ink-subtle">
          Only members of your communities can see your profile. Your contact details stay private unless you
          accept a connection and choose to share them.
        </p>
        <p className="mt-3 text-center text-xs leading-relaxed text-ink-subtle">
          By signing in you agree to the{" "}
          <Link href="/terms" className="underline hover:text-ink">
            Terms
          </Link>{" "}
          and the{" "}
          <Link href="/privacy" className="underline hover:text-ink">
            Privacy notice
          </Link>
          .
        </p>
      </div>
    </div>
  );
}

async function SignInPanel({ searchParams }: { searchParams: PageProps<"/sign-in">["searchParams"] }) {
  const params = await searchParams;
  const next = safeNextPath(params.next);
  const errorKey = typeof params.error === "string" ? params.error : undefined;
  const error = errorKey ? errorMessages[errorKey] ?? errorMessages.google : undefined;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const isLocalSupabase = /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:\/|$)/i.test(supabaseUrl);

  if (!isSupabaseConfigured()) {
    return (
      <p className="text-[15px] text-ink-muted">
        Sign-in isn&apos;t connected on this copy of GRPLY yet. Add the Supabase keys from{" "}
        <code className="rounded bg-sunken px-1.5 py-0.5 text-sm">.env.example</code> to{" "}
        <code className="rounded bg-sunken px-1.5 py-0.5 text-sm">.env.local</code> and restart.
      </p>
    );
  }

  return (
    <>
      {error && (
        <p role="alert" className="mb-5 rounded-xl bg-danger-50 px-4 py-3 text-sm font-medium text-danger-700">
          {error}
        </p>
      )}
      {isLocalSupabase && (
        <p className="mb-5 text-sm text-ink-muted">
          Local testing only: sign-in emails are captured, not sent to Gmail. Open{" "}
          <a href="http://127.0.0.1:54324" target="_blank" rel="noreferrer" className="font-semibold text-primary-700 underline">
            Mailpit
          </a>{" "}
          to get your link.
        </p>
      )}
      <SignInForm next={next} isLocalSupabase={isLocalSupabase} />
    </>
  );
}

function FormSkeleton() {
  return (
    <div className="flex flex-col gap-6" role="status">
      <span className="sr-only">Loading…</span>
      <Skeleton className="h-12 w-full rounded-full" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-12 w-full rounded-xl" />
      <Skeleton className="h-12 w-full rounded-full" />
    </div>
  );
}
