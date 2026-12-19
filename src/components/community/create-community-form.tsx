"use client";

import { useActionState } from "react";
import { createCommunity, type ActionState } from "@/app/actions/membership";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";

const kinds = [
  { value: "residential", label: "Residential society" },
  { value: "professional", label: "Professional network" },
  { value: "interest", label: "Interest group" },
  { value: "marketplace", label: "Buy & sell community" },
];

export function CreateCommunityForm({ isPrivateDemo = false }: { isPrivateDemo?: boolean }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(createCommunity, { status: "idle" });

  return (
    <form action={action} className="flex flex-col gap-5 rounded-3xl border border-line bg-surface p-5 sm:p-6">
      <Field label="Community name">
        {(props) => <Input {...props} name="name" required minLength={3} maxLength={60} placeholder="e.g. Sunrise Apartments, HSR Layout" />}
      </Field>
      <Field label="What kind of community is it?">
        {(props) => (
          <select
            {...props}
            name="kind"
            defaultValue="residential"
            className="h-12 w-full rounded-xl border border-line-strong bg-surface px-4 text-base text-ink focus:border-primary-500 focus:outline-none focus:ring-4 focus:ring-primary-500/15"
          >
            {kinds.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </select>
        )}
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Locality">{(props) => <Input {...props} name="locality" required maxLength={60} placeholder="e.g. Indiranagar" />}</Field>
        <Field label="City">{(props) => <Input {...props} name="city" required maxLength={60} placeholder="e.g. Bengaluru" />}</Field>
      </div>
      <Field label="About" optional hint="A line or two so people know what this community is for.">
        {(props) => <Textarea {...props} name="description" rows={3} maxLength={300} />}
      </Field>

      <p className="rounded-2xl bg-primary-50 px-4 py-3 text-sm text-primary-800">
        {isPrivateDemo
          ? "This private demo community cannot be joined by others. Use fictional details only. Exiting the demo deletes it."
          : <>New communities are <strong>approval-only</strong>: people who use your link or code send a request, and you accept or reject each one.</>}
      </p>

      {state.status === "error" && (
        <p role="alert" className="rounded-xl bg-danger-50 px-4 py-3 text-sm font-medium text-danger-700">
          {state.message}
        </p>
      )}
      <Button type="submit" size="lg" loading={pending}>
        Create community
      </Button>
    </form>
  );
}
