"use client";

import { Ban, Check, FlaskConical, Sparkles, Undo2, UserMinus, UserX, X } from "lucide-react";
import { useActionState } from "react";
import {
  answerConnectionRequest,
  blockMember,
  removeConnection,
  simulateIncomingRequest,
  simulateSampleAnswer,
  unblockMember,
  withdrawConnectionRequest,
  type AnswerState,
} from "@/app/actions/connections";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

const first = (name: string) => name.split(" ")[0];

function ErrorLine({ state }: { state: AnswerState }) {
  if (state.status !== "error") return null;
  return (
    <p role="alert" className="w-full text-sm font-medium text-danger-600">
      {state.message}
    </p>
  );
}

/** Accept (one tap) or Decline (confirmed) a request sent to you. */
export function AnswerButtons({ requestId, name }: { requestId: string; name: string }) {
  const [state, accept, pending] = useActionState<AnswerState, FormData>(answerConnectionRequest, { status: "idle" });
  return (
    <div className="flex flex-wrap items-center gap-2">
      <form action={accept}>
        <input type="hidden" name="requestId" value={requestId} />
        <input type="hidden" name="answer" value="accept" />
        <Button
          type="submit"
          size="sm"
          loading={pending}
          disabled={pending}
          icon={<Check aria-hidden className="size-4" />}
          aria-label={`Accept ${name}'s request`}
        >
          {pending ? "Accepting" : "Accept"}
        </Button>
      </form>
      <ConfirmDialog
        triggerLabel="Decline"
        triggerIcon={<X aria-hidden className="size-4" />}
        icon={X}
        tone="neutral"
        title={`Decline ${first(name)}'s request?`}
        body={
          <p>
            {first(name)} will see that it wasn&apos;t accepted and can&apos;t ask again for 30 days. Nothing else
            changes.
          </p>
        }
        confirmLabel="Decline"
        pendingLabel="Declining"
        cancelLabel="Keep it"
        action={answerConnectionRequest}
        fields={{ requestId, answer: "decline" }}
      />
      <ErrorLine state={state} />
    </div>
  );
}

/** Withdraw your own pending request (confirmed). */
export function WithdrawButton({ requestId, name }: { requestId: string; name: string }) {
  return (
    <ConfirmDialog
      triggerLabel="Withdraw"
      triggerIcon={<Undo2 aria-hidden className="size-4" />}
      icon={Undo2}
      tone="neutral"
      title={`Withdraw your request to ${first(name)}?`}
      body={<p>It disappears from {first(name)}&apos;s requests. You can ask again later.</p>}
      confirmLabel="Withdraw"
      pendingLabel="Withdrawing"
      cancelLabel="Keep it"
      action={withdrawConnectionRequest}
      fields={{ requestId }}
    />
  );
}

/** End a connection without blocking (confirmed). Quieter than Block on purpose. */
export function RemoveConnectionButton({ userId, name }: { userId: string; name: string }) {
  return (
    <ConfirmDialog
      triggerLabel="Remove connection"
      triggerIcon={<UserMinus aria-hidden className="size-4" />}
      icon={UserMinus}
      tone="neutral"
      title={`Remove your connection with ${first(name)}?`}
      body={
        <ul className="list-disc space-y-1 pl-5">
          <li>You&apos;ll stop seeing each other&apos;s shared contact details.</li>
          <li>
            {first(name)} can&apos;t ask to connect with you again for 30 days. You can send {first(name)} a new
            connection request, subject to the usual limits and eligibility.
          </li>
          <li>This doesn&apos;t block {first(name)}. To block, use Block on their profile.</li>
        </ul>
      }
      confirmLabel="Remove"
      pendingLabel="Removing"
      cancelLabel="Keep connection"
      action={removeConnection}
      fields={{ userId }}
    />
  );
}

/** Block or unblock someone, from their profile. */
export function BlockButton({ userId, name, blocked }: { userId: string; name: string; blocked: boolean }) {
  if (blocked) {
    return (
      <ConfirmDialog
        triggerLabel={`Unblock ${first(name)}`}
        icon={Ban}
        tone="neutral"
        title={`Unblock ${first(name)}?`}
        body={<p>You&apos;ll be able to ask each other to connect again.</p>}
        confirmLabel="Unblock"
        pendingLabel="Unblocking"
        action={unblockMember}
        fields={{ userId }}
      />
    );
  }
  return (
    <ConfirmDialog
      triggerLabel={`Block ${first(name)}`}
      triggerIcon={<UserX aria-hidden className="size-4" />}
      triggerClassName="text-ink-subtle"
      icon={UserX}
      title={`Block ${first(name)}?`}
      body={
        <ul className="list-disc space-y-1 pl-5">
          <li>Any request or connection between you ends, and you can&apos;t ask each other to connect.</li>
          <li>{first(name)} can no longer see any contact you shared.</li>
          <li>{first(name)} isn&apos;t told. You can unblock any time from this page.</li>
        </ul>
      }
      confirmLabel="Block"
      pendingLabel="Blocking"
      action={blockMember}
      fields={{ userId }}
    />
  );
}

/** Demo only: let a sample neighbour answer the guest's request. Clearly simulated. */
export function SimulateAnswer({ requestId, name }: { requestId: string; name: string }) {
  const [state, run, pending] = useActionState<AnswerState, FormData>(simulateSampleAnswer, { status: "idle" });
  return (
    <form action={run} className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-marigold-500 bg-marigold-50 px-3 py-2.5">
      <input type="hidden" name="requestId" value={requestId} />
      <p className="flex w-full items-center gap-1.5 text-xs font-semibold text-marigold-800">
        <FlaskConical aria-hidden className="size-3.5" />
        Demo: sample neighbours can&apos;t answer, so simulate {first(name)}&apos;s reply.
      </p>
      <Button type="submit" name="answer" value="accept" size="sm" variant="secondary" disabled={pending}>
        Simulate accept
      </Button>
      <Button type="submit" name="answer" value="decline" size="sm" variant="ghost" disabled={pending}>
        Simulate decline
      </Button>
      <ErrorLine state={state} />
    </form>
  );
}

/** Demo only: a sample neighbour asks to connect with the guest. */
export function SimulateIncoming() {
  const [state, run, pending] = useActionState<AnswerState>(simulateIncomingRequest, { status: "idle" });
  return (
    <form action={run} className="flex flex-col items-center gap-2">
      <Button type="submit" variant="secondary" loading={pending} disabled={pending} icon={<Sparkles aria-hidden className="size-4" />}>
        Show me a sample request
      </Button>
      <p className="text-xs text-ink-subtle">Simulated, for the demo only.</p>
      <ErrorLine state={state} />
    </form>
  );
}
