"use client";

import { CheckCircle2, Clock3, Handshake, Hourglass, Inbox, UserPlus, UserRoundCheck } from "lucide-react";
import { useActionState, useEffect, useRef, useState } from "react";
import { sendConnectionRequest, type SendState } from "@/app/actions/connections";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/field";
import { cleanNote, NOTE_LIMIT, noteError, unavailableText } from "@/lib/connections/rules";
import type { ConnectionState } from "@/lib/connections/rules";
import { cn } from "@/lib/utils";

type Props = {
  person: { id: string; name: string };
  state: ConnectionState;
  /** The offering that led here, kept as context on the request. */
  offering?: { id: string; label: string } | null;
  /** The request and reply that led here (verified again by the database). */
  context?: { requestId: string; replyId: string; title: string } | null;
  /** Approved discovery request for an unlocked cross-community result. */
  discoveryRequestId?: string | null;
  /** Override the visible label, e.g. "Connect with Chitra" on a reply. */
  label?: string;
  /** Quieter style where Connect sits beside other actions (reply cards). */
  variant?: "primary" | "soft";
  /** When a request can't be sent right now, say why (search cards); otherwise show nothing. */
  explainUnavailable?: boolean;
  communityId?: string | null;
  size?: "sm" | "md";
  className?: string;
};

/**
 * Connect, or where things stand: Requested, Answer their request, Connected.
 * Sending opens a small dialog for an optional note.
 */
export function ConnectButton({
  person,
  state,
  offering = null,
  context = null,
  discoveryRequestId = null,
  communityId = null,
  size = "md",
  className,
  label = "Connect",
  variant = "primary",
  explainUnavailable = false,
}: Props) {
  const firstName = person.name.split(" ")[0];
  const dialog = useRef<HTMLDialogElement>(null);
  // Once opened, the dialog stays mounted so its "Request sent" message
  // survives the refresh that turns this button into "Requested".
  const [opened, setOpened] = useState(false);
  // Close when this page is hidden or left, or the open modal would block the next page.
  useEffect(() => {
    const el = dialog.current;
    return () => el?.close();
  }, []);

  let trigger = null;
  if (state.kind === "requested") {
    trigger = (
      <ButtonLink
        href="/me/connections?tab=sent"
        variant="secondary"
        size={size}
        className={className}
        icon={<Clock3 aria-hidden className="size-4" />}
        aria-label={`Request sent to ${firstName}. See sent requests`}
      >
        Requested
      </ButtonLink>
    );
  } else if (state.kind === "incoming") {
    trigger = (
      <ButtonLink
        href="/me/connections"
        variant="soft"
        size={size}
        className={className}
        icon={<Inbox aria-hidden className="size-4" />}
        aria-label={`${firstName} asked to connect with you. Answer their request`}
      >
        Answer request
      </ButtonLink>
    );
  } else if (state.kind === "connected") {
    trigger = (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full bg-success-50 font-semibold text-success-700",
          size === "sm" ? "h-9 px-3.5 text-sm" : "h-11 px-5 text-[15px]",
          className,
        )}
      >
        <UserRoundCheck aria-hidden className="size-4" />
        Connected
      </span>
    );
  } else if (explainUnavailable && (state.kind === "cooldown" || state.kind === "wait" || state.kind === "limited")) {
    // No button the database would refuse; just when it becomes possible.
    trigger = (
      <p className={cn("inline-flex items-center gap-1.5 text-sm text-ink-muted", className)}>
        <Hourglass aria-hidden className="size-4 shrink-0 text-ink-subtle" />
        {unavailableText(state)}
      </p>
    );
  } else if (state.kind === "none") {
    trigger = (
      <Button
        type="button"
        size={size}
        variant={variant}
        className={className}
        icon={<UserPlus aria-hidden className="size-4" />}
        onClick={() => {
          setOpened(true);
          dialog.current?.showModal();
        }}
        aria-label={`Connect with ${person.name}`}
      >
        {label}
      </Button>
    );
  }

  return (
    <>
      {trigger}
      {(state.kind === "none" || opened) && (
        <dialog
          ref={dialog}
          aria-labelledby={`connect-${person.id}`}
          className="m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl border border-line bg-surface p-0 text-ink shadow-lift backdrop:bg-ink/40 backdrop:backdrop-blur-sm max-sm:mb-0 max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none"
        >
          <ConnectForm
            person={person}
            firstName={firstName}
            offering={offering}
            context={context}
            discoveryRequestId={discoveryRequestId}
            communityId={communityId}
            close={() => dialog.current?.close()}
          />
        </dialog>
      )}
    </>
  );
}

function ConnectForm({
  person,
  firstName,
  offering,
  context,
  discoveryRequestId,
  communityId,
  close,
}: {
  person: { id: string; name: string };
  firstName: string;
  offering: { id: string; label: string } | null;
  context: { requestId: string; replyId: string; title: string } | null;
  discoveryRequestId: string | null;
  communityId: string | null;
  close: () => void;
}) {
  const [result, send, pending] = useActionState<SendState, FormData>(sendConnectionRequest, { status: "idle" });
  const [note, setNote] = useState("");
  const cleaned = cleanNote(note);
  const liveError = noteError(cleaned);
  const titleId = `connect-${person.id}`;

  if (result.status === "sent" || result.status === "exists") {
    const they = result.status === "exists" && result.outcome === "they_requested";
    return (
      <div className="p-6" role="status">
        <span className="mb-4 grid size-12 place-items-center rounded-full bg-success-50 text-success-600">
          {they ? <Handshake aria-hidden className="size-6" /> : <CheckCircle2 aria-hidden className="size-6" />}
        </span>
        <h2 id={titleId} className="text-lg font-bold">
          {result.status === "sent"
            ? "Request sent"
            : they
              ? `${firstName} already asked to connect with you`
              : result.outcome === "already_connected"
                ? `You're already connected with ${firstName}`
                : `You've already asked ${firstName}`}
        </h2>
        <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">
          {they
            ? "Answer their request instead. If you accept, you're connected."
            : `${firstName} will see your request in their Connections. You'll see their answer in yours.`}
        </p>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <Button type="button" variant="ghost" onClick={close}>
            Done
          </Button>
          {/* Close first: a modal dialog left open on the previous page would block the next one. */}
          <ButtonLink href={they ? "/me/connections" : "/me/connections?tab=sent"} variant="secondary" onClick={close}>
            {they ? "Answer their request" : "See sent requests"}
          </ButtonLink>
        </div>
      </div>
    );
  }

  const fieldError = liveError ?? (result.status === "error" && result.field === "note" ? result.message : undefined);

  return (
    <form action={send} className="flex flex-col gap-4 p-6">
      <input type="hidden" name="to" value={person.id} />
      <input type="hidden" name="name" value={person.name} />
      {offering && <input type="hidden" name="offering" value={offering.id} />}
      {context && (
        <>
          <input type="hidden" name="request" value={context.requestId} />
          <input type="hidden" name="reply" value={context.replyId} />
        </>
      )}
      {discoveryRequestId && <input type="hidden" name="discoveryRequest" value={discoveryRequestId} />}
      {communityId && <input type="hidden" name="community" value={communityId} />}

      <div>
        <h2 id={titleId} className="text-lg font-bold">
          Ask {firstName} to connect
        </h2>
        <p className="mt-1.5 text-[15px] leading-relaxed text-ink-muted">
          {firstName} sees your profile and note, then accepts or declines. Contact details stay private, and
          they&apos;re shared after acceptance only if each of you chooses to.
        </p>
      </div>

      {context ? (
        <p className="rounded-xl bg-paper px-3.5 py-2.5 text-sm text-ink-muted">
          Related to <span className="font-semibold text-ink">&ldquo;{context.title}&rdquo;</span>. {firstName} will see
          which request it&apos;s about.
        </p>
      ) : (
        offering && (
          <p className="rounded-xl bg-paper px-3.5 py-2.5 text-sm text-ink-muted">
            About <span className="font-semibold text-ink">{offering.label}</span>
          </p>
        )
      )}

      <Field
        label="Add a note"
        optional
        error={fieldError}
        hint={`${cleaned.length}/${NOTE_LIMIT} · Say why you'd like to connect. No phone numbers or emails.`}
      >
        {(props) => (
          <Textarea
            {...props}
            name="note"
            rows={3}
            value={note}
            maxLength={NOTE_LIMIT + 20}
            onChange={(e) => setNote(e.target.value)}
            placeholder={
              context
                ? "e.g. Thanks for your reply! Could we talk about it?"
                : offering
                ? `e.g. I saw your ${offering.label.toLowerCase()} and wanted to ask about it.`
                : "e.g. We're neighbours in B block and I'd love to say hello."
            }
          />
        )}
      </Field>

      {result.status === "error" && result.field !== "note" && (
        <p role="alert" className="rounded-xl bg-danger-50 px-4 py-3 text-sm font-medium text-danger-700">
          {result.message}
        </p>
      )}

      <div className="flex flex-wrap justify-end gap-3">
        <Button type="button" variant="ghost" onClick={close} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" loading={pending} disabled={pending || Boolean(liveError)}>
          {pending ? "Sending" : "Send request"}
        </Button>
      </div>
    </form>
  );
}
