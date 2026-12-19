"use client";

import { ShieldCheck } from "lucide-react";
import { useActionState } from "react";
import { requestToJoin, type ActionState } from "@/app/actions/membership";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";

/** Approval-only community: the person sends their mobile number and a short note to the admin. */
export function JoinRequestForm({ code, communityName }: { code: string; communityName: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(requestToJoin, { status: "idle" });

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="code" value={code} />
      <p className="text-sm text-ink-muted">
        {communityName} is approval-only. The admin checks your number against their member list and accepts or rejects.
      </p>
      <Field label="Your mobile number" hint="Only the admin sees it, and only to check it against their member list.">
        {(props) => (
          <Input {...props} name="phone" type="tel" inputMode="tel" autoComplete="tel" required placeholder="98765 43210" />
        )}
      </Field>
      <Field label="Note for the admin" optional hint="e.g. your flat number or how you know the community.">
        {(props) => <Input {...props} name="note" maxLength={140} placeholder="Flat 4B, Tower 2" />}
      </Field>
      {state.status === "error" && (
        <p role="alert" className="rounded-xl bg-danger-50 px-4 py-3 text-sm font-medium text-danger-700">
          {state.message}
        </p>
      )}
      <Button type="submit" size="lg" loading={pending} icon={<ShieldCheck aria-hidden className="size-5" />}>
        Request to join
      </Button>
    </form>
  );
}
