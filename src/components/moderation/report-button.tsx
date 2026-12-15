"use client";

import { CheckCircle2, Flag, ShieldAlert } from "lucide-react";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import { reportContent, type ReportState } from "@/app/actions/moderation";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/field";
import { DETAILS_LIMIT, detailsError, REPORT_REASONS, type ReportTarget } from "@/lib/moderation/rules";
import { cn } from "@/lib/utils";

const what: Record<ReportTarget, string> = { request: "request", reply: "reply", profile: "profile" };

/**
 * Report something to the community admins. They see the reason and what
 * was reported, never who reported it.
 */
export function ReportButton({
  type,
  targetId,
  communityId,
  label,
  iconOnly = false,
  className,
}: {
  type: ReportTarget;
  targetId: string;
  communityId?: string;
  /** Visible text, e.g. "Report Priya". Also the accessible name. */
  label: string;
  /** Just the flag (tight spaces such as reply actions); the label stays as its accessible name. */
  iconOnly?: boolean;
  className?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  // Each opening starts a fresh form (a second attempt then meets the duplicate check).
  const [opened, setOpened] = useState(0);
  useEffect(() => {
    const el = dialog.current;
    return () => el?.close();
  }, []);

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size={iconOnly ? "icon" : "sm"}
        className={cn(iconOnly ? "size-9 text-ink-subtle" : "text-ink-subtle", className)}
        icon={<Flag aria-hidden className="size-4" />}
        aria-label={label}
        title={iconOnly ? label : undefined}
        onClick={() => {
          setOpened((n) => n + 1);
          dialog.current?.showModal();
        }}
      >
        {iconOnly ? null : label}
      </Button>
      <dialog
        ref={dialog}
        aria-labelledby={`report-${targetId}`}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl border border-line bg-surface p-0 text-ink shadow-lift backdrop:bg-ink/40 backdrop:backdrop-blur-sm max-sm:mb-0 max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none"
      >
        {opened > 0 && (
          <ReportForm
            key={opened}
            type={type}
            targetId={targetId}
            communityId={communityId}
            close={() => dialog.current?.close()}
          />
        )}
      </dialog>
    </>
  );
}

function ReportForm({
  type,
  targetId,
  communityId,
  close,
}: {
  type: ReportTarget;
  targetId: string;
  communityId?: string;
  close: () => void;
}) {
  const [state, send, pending] = useActionState<ReportState, FormData>(reportContent, { status: "idle" });
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const liveError = detailsError(details.trim());
  const titleId = `report-${targetId}`;
  const warningId = useId();

  if (state.status === "sent") {
    return (
      <div className="p-6" role="status">
        <span className="mb-4 grid size-12 place-items-center rounded-full bg-success-50 text-success-600">
          <CheckCircle2 aria-hidden className="size-6" />
        </span>
        <h2 id={titleId} className="text-lg font-bold">
          Thanks for reporting
        </h2>
        <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">
          The community admins will look at it. They see the reason and what you reported, not who reported it.
        </p>
        <div className="mt-6 flex justify-end">
          <Button type="button" variant="secondary" onClick={close}>
            Done
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form action={send} className="flex flex-col gap-4 p-6">
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="target" value={targetId} />
      {communityId && <input type="hidden" name="community" value={communityId} />}

      <div>
        <h2 id={titleId} className="text-lg font-bold">
          Report this {what[type]}
        </h2>
        <p className="mt-1.5 text-[15px] leading-relaxed text-ink-muted">
          The community admins will see the reason and what you reported. They won&apos;t see who reported it.
        </p>
      </div>

      <fieldset>
        <legend className="text-sm font-semibold text-ink">What&apos;s wrong?</legend>
        <div className="mt-2 flex flex-col gap-1.5">
          {REPORT_REASONS.map((r) => (
            <label
              key={r.value}
              className={cn(
                "flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3.5 text-[15px] transition-colors",
                reason === r.value ? "border-primary-600 bg-primary-50" : "border-line hover:bg-sunken",
              )}
            >
              <input
                type="radio"
                name="reason"
                value={r.value}
                checked={reason === r.value}
                onChange={() => setReason(r.value)}
                className="size-4 accent-primary-600"
              />
              {r.label}
            </label>
          ))}
        </div>
        {state.status === "error" && state.field === "reason" && (
          <p className="mt-1.5 text-sm font-medium text-danger-600">{state.message}</p>
        )}
      </fieldset>

      <p id={warningId} className="-mb-2 flex items-start gap-2 rounded-xl bg-sunken px-3.5 py-2.5 text-sm text-ink-muted">
        <ShieldAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-ink-subtle" />
        <span>
          <strong className="font-semibold text-ink">Don&apos;t include anything that identifies you.</strong> Admins
          read this note, so leave out your name, flat number or details only you would know.
        </span>
      </p>

      <Field
        label="Anything the admins should know?"
        optional
        error={liveError ?? (state.status === "error" && state.field === "details" ? state.message : undefined)}
        hint={`${details.trim().length}/${DETAILS_LIMIT} · No phone numbers or emails.`}
      >
        {(props) => (
          <Textarea
            {...props}
            aria-describedby={[props["aria-describedby"], warningId].filter(Boolean).join(" ")}
            name="details"
            rows={3}
            value={details}
            maxLength={DETAILS_LIMIT + 20}
            onChange={(e) => setDetails(e.target.value)}
          />
        )}
      </Field>

      {state.status === "error" && !state.field && (
        <p role="alert" className="rounded-xl bg-danger-50 px-4 py-3 text-sm font-medium text-danger-700">
          {state.message}
        </p>
      )}

      <div className="flex flex-wrap justify-end gap-3">
        <Button type="button" variant="ghost" onClick={close} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" loading={pending} disabled={pending || !reason || Boolean(liveError)}>
          {pending ? "Sending" : "Send report"}
        </Button>
      </div>
    </form>
  );
}
