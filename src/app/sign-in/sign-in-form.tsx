"use client";

import { MailCheck, Mail } from "lucide-react";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { sendEmailLink, signInWithGoogle, type EmailLinkState } from "./actions";

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5">
      <path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.56-5.17 3.56-8.81Z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.88-3.01c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.28v3.11A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.29 14.28a7.2 7.2 0 0 1 0-4.56V6.61H1.28a12 12 0 0 0 0 10.78l4.01-3.11Z" />
      <path fill="#EA4335" d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.44-3.44A11.53 11.53 0 0 0 12 0 12 12 0 0 0 1.28 6.61l4.01 3.11C6.23 6.88 8.88 4.77 12 4.77Z" />
    </svg>
  );
}

function GoogleButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="secondary" size="lg" loading={pending} icon={<GoogleMark />} className="w-full">
      Continue with Google
    </Button>
  );
}

function EmailButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" loading={pending} icon={<Mail aria-hidden className="size-5" />} className="w-full">
      Email me a sign-in link
    </Button>
  );
}

export function SignInForm({ next, isLocalSupabase }: { next: string; isLocalSupabase: boolean }) {
  const [state, formAction] = useActionState<EmailLinkState, FormData>(sendEmailLink, { status: "idle" });
  const [editing, setEditing] = useState(false);

  if (state.status === "sent" && !editing) {
    return (
      <div role="status" className="animate-fade-up text-center">
        <span className="mx-auto mb-4 grid size-14 place-items-center rounded-full bg-success-50 text-success-600">
          <MailCheck aria-hidden className="size-7" />
        </span>
        <h2 className="text-lg font-bold">Check your email</h2>
        <p className="mt-2 text-[15px] text-ink-muted">
          {isLocalSupabase ? (
            <>
              The sign-in email for <span className="font-semibold text-ink">{state.email}</span> is in local Mailpit.
              Open it there to continue; it won&apos;t arrive in Gmail during local development.
            </>
          ) : (
            <>
              We sent a sign-in link to <span className="font-semibold text-ink">{state.email}</span>. Open it on
              this phone to continue. It may take a minute, and it might land in spam.
            </>
          )}
        </p>
        {isLocalSupabase && (
          <a
            href="http://127.0.0.1:54324"
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex min-h-11 items-center justify-center rounded-full bg-primary-600 px-5 text-sm font-semibold text-white hover:bg-primary-700"
          >
            Open Mailpit
          </a>
        )}
        <Button variant="ghost" size="sm" className="mt-4" onClick={() => setEditing(true)}>
          Use a different email
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {!isLocalSupabase && (
        <>
          <form action={signInWithGoogle}>
            <input type="hidden" name="next" value={next} />
            <GoogleButton />
          </form>

          <div className="flex items-center gap-3 text-xs font-medium uppercase tracking-wider text-ink-subtle">
            <span className="h-px flex-1 bg-line" />
            or
            <span className="h-px flex-1 bg-line" />
          </div>
        </>
      )}

      <form action={(formData) => { setEditing(false); formAction(formData); }} className="flex flex-col gap-4" noValidate>
        <input type="hidden" name="next" value={next} />
        <Field
          label="Email address"
          error={state.status === "error" ? state.message : undefined}
          hint="We'll email you a link. No password needed."
        >
          {(props) => (
            <Input
              {...props}
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="you@example.com"
              defaultValue={state.status !== "idle" ? state.email : undefined}
              required
            />
          )}
        </Field>
        <EmailButton />
      </form>
    </div>
  );
}
