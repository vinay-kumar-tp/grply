"use client";

import type { LucideIcon } from "lucide-react";
import { useActionState, useEffect, useRef, type ReactNode } from "react";
import type { AnswerState } from "@/app/actions/connections";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type ButtonProps = Parameters<typeof Button>[0];

/**
 * A button that asks "are you sure?" in a dialog before running a server
 * action. Errors stay in the dialog; it closes itself when the action is done.
 */
export function ConfirmDialog({
  triggerLabel,
  triggerIcon,
  triggerVariant = "ghost",
  triggerSize = "sm",
  triggerClassName,
  icon: Icon,
  iconNode,
  tone = "danger",
  title,
  body,
  confirmLabel,
  pendingLabel,
  cancelLabel = "Cancel",
  action,
  fields,
}: {
  triggerLabel: string;
  triggerIcon?: ReactNode;
  triggerVariant?: ButtonProps["variant"];
  triggerSize?: ButtonProps["size"];
  triggerClassName?: string;
  /** The dialog's icon, from client components. */
  icon?: LucideIcon;
  /** The same as an element, from server components (a component can't cross into a client component). */
  iconNode?: ReactNode;
  tone?: "danger" | "neutral";
  title: string;
  body: ReactNode;
  confirmLabel: string;
  pendingLabel: string;
  cancelLabel?: string;
  action: (prev: AnswerState, formData: FormData) => Promise<AnswerState>;
  fields: Record<string, string>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, run, pending] = useActionState<AnswerState, FormData>(action, { status: "idle" });

  useEffect(() => {
    if (state.status === "done") dialog.current?.close();
  }, [state]);
  // Close when this page is hidden or left, or the open modal would block the next page.
  useEffect(() => {
    const el = dialog.current;
    return () => el?.close();
  }, []);

  const titleId = `confirm-${Object.values(fields).join("-")}-${confirmLabel.replace(/\W+/g, "-")}`;

  return (
    <>
      <Button
        type="button"
        variant={triggerVariant}
        size={triggerSize}
        className={triggerClassName}
        icon={triggerIcon}
        onClick={() => dialog.current?.showModal()}
      >
        {triggerLabel}
      </Button>

      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl border border-line bg-surface p-0 text-ink shadow-lift backdrop:bg-ink/40 backdrop:backdrop-blur-sm"
      >
        <form action={run} className="p-6">
          {Object.entries(fields).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          <span
            className={cn(
              "mb-4 grid size-12 place-items-center rounded-full",
              tone === "danger" ? "bg-danger-50 text-danger-600" : "bg-sunken text-ink-muted",
            )}
          >
            {iconNode ?? (Icon ? <Icon aria-hidden className="size-6" /> : null)}
          </span>
          <h2 id={titleId} className="text-lg font-bold">
            {title}
          </h2>
          <div className="mt-2 text-[15px] leading-relaxed text-ink-muted">{body}</div>
          {state.status === "error" && (
            <p role="alert" className="mt-4 rounded-xl bg-danger-50 px-4 py-3 text-sm font-medium text-danger-700">
              {state.message}
            </p>
          )}
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <Button type="button" variant="ghost" onClick={() => dialog.current?.close()} disabled={pending}>
              {cancelLabel}
            </Button>
            <Button type="submit" variant={tone === "danger" ? "danger" : "secondary"} loading={pending} disabled={pending}>
              {pending ? pendingLabel : confirmLabel}
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
