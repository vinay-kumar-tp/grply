"use client";

import { Trash2 } from "lucide-react";
import { useActionState, useEffect, useRef } from "react";
import { deleteRequest, type DeleteState } from "@/app/actions/requests";
import { Button } from "@/components/ui/button";

/** Delete with a confirmation dialog. Only rendered while nobody has replied. */
export function DeleteRequestButton({ requestId }: { requestId: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, action, pending] = useActionState<DeleteState, FormData>(deleteRequest, { status: "idle" });

  // Keep the dialog open to show a refusal (e.g. someone replied meanwhile).
  useEffect(() => {
    if (state.status === "error" && !dialog.current?.open) dialog.current?.showModal();
  }, [state]);

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        className="text-danger-600 hover:bg-danger-50 hover:text-danger-700"
        icon={<Trash2 aria-hidden className="size-4" />}
        onClick={() => dialog.current?.showModal()}
      >
        Delete
      </Button>

      <dialog
        ref={dialog}
        aria-labelledby="delete-title"
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl border border-line bg-surface p-0 text-ink shadow-lift backdrop:bg-ink/40 backdrop:backdrop-blur-sm"
      >
        <form action={action} className="p-6">
          <input type="hidden" name="requestId" value={requestId} />
          <span className="mb-4 grid size-12 place-items-center rounded-full bg-danger-50 text-danger-600">
            <Trash2 aria-hidden className="size-6" />
          </span>
          <h2 id="delete-title" className="text-lg font-bold">
            Delete this request?
          </h2>
          <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">
            It will be removed permanently. Nobody has replied yet, so no neighbour&apos;s answer is lost.
          </p>
          {state.status === "error" && (
            <p role="alert" className="mt-4 rounded-xl bg-danger-50 px-4 py-3 text-sm font-medium text-danger-700">
              {state.message}
            </p>
          )}
          <div className="mt-6 flex justify-end gap-3">
            <Button type="button" variant="ghost" onClick={() => dialog.current?.close()} disabled={pending}>
              Keep it
            </Button>
            <Button type="submit" variant="danger" loading={pending} disabled={pending}>
              {pending ? "Deleting" : "Delete request"}
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
