"use client";

import { Mail, ShieldCheck } from "lucide-react";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { sendEmailCode, signInWithGoogle, verifyEmailCode, type EmailOtpState } from "./actions";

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


function SubmitButton({ children, icon }: { children: React.ReactNode; icon: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" loading={pending} icon={icon} className="w-full">
      {children}
    </Button>
  );
}

export function SignInForm({ next, isLocalSupabase }: { next: string; isLocalSupabase: boolean }) {
  const [sendState, sendAction] = useActionState<EmailOtpState, FormData>(sendEmailCode, { status: "idle" });
  const [verifyState, verifyAction] = useActionState<EmailOtpState, FormData>(verifyEmailCode, { status: "idle" });
  const [editing, setEditing] = useState(false);

  if (sendState.status === "sent" && !editing) {
    return (
      <form action={verifyAction} className="animate-fade-up flex flex-col gap-4" noValidate>
        <input type="hidden" name="email" value={sendState.email} />
        <input type="hidden" name="next" value={next} />
        <div className="text-center">
          <span className="mx-auto mb-4 grid size-14 place-items-center rounded-full bg-success-50 text-success-600">
            <ShieldCheck aria-hidden className="size-7" />
          </span>
          <h2 className="text-lg font-bold">Enter the code</h2>
          <p className="mt-2 text-[15px] text-ink-muted">
            We sent a 6-digit code by email to <span className="font-semibold text-ink">{sendState.email}</span>. It may take a minute; check spam too.
          </p>
        </div>
        <Field
          label="6-digit code"
          error={verifyState.status === "error" ? verifyState.message : undefined}
        >
          {(props) => (
            <Input
              {...props}
              name="token"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="123456"
              required
            />
          )}
        </Field>
        <SubmitButton icon={<ShieldCheck aria-hidden className="size-5" />}>Verify and continue</SubmitButton>
        <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(true)}>
          Use a different email
        </Button>
      </form>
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

      <form
        action={(formData) => {
          setEditing(false);
          sendAction(formData);
        }}
        className="flex flex-col gap-4"
        noValidate
      >
        <input type="hidden" name="next" value={next} />
        <Field
          label="Email address"
          error={sendState.status === "error" ? sendState.message : undefined}
          hint="We'll email you a 6-digit code. No password needed."
        >
          {(props) => (
            <Input
              {...props}
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="you@example.com"
              defaultValue={sendState.status !== "idle" ? sendState.email : undefined}
              required
            />
          )}
        </Field>
        <SubmitButton icon={<Mail aria-hidden className="size-5" />}>Email me a code</SubmitButton>
      </form>
    </div>
  );
}
