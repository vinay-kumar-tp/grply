"use client";

import { FileSpreadsheet, Upload } from "lucide-react";
import { useActionState, useRef, useState, useTransition } from "react";
import { addRosterEntry, importRoster, type ActionState } from "@/app/actions/membership";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { MAX_UPLOAD_ROWS, normalizeIndianMobile, parseRosterFile, type RosterRow } from "@/lib/roster/parse";

const attestText = "I have permission to use these names and numbers to check who is asking to join this community.";

function Attest({ name = "attest", checked, onChange }: { name?: string; checked?: boolean; onChange?: (v: boolean) => void }) {
  return (
    <label className="flex items-start gap-3 text-sm text-ink">
      <input
        type="checkbox"
        name={name}
        checked={checked}
        onChange={onChange ? (e) => onChange(e.target.checked) : undefined}
        className="mt-0.5 size-5 shrink-0 accent-[var(--color-primary-600)]"
      />
      <span>{attestText}</span>
    </label>
  );
}

/** Upload an Excel/CSV list. Parsed in the browser; the admin previews it before anything is sent. */
export function RosterUpload() {
  const input = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<RosterRow[]>([]);
  const [fileName, setFileName] = useState("");
  const [attested, setAttested] = useState(false);
  const [result, setResult] = useState<ActionState>({ status: "idle" });
  const [pending, start] = useTransition();

  const valid = rows.filter((r) => normalizeIndianMobile(r.phone)).length;

  async function onFile(file?: File) {
    setResult({ status: "idle" });
    setRows([]);
    if (!file) return;
    try {
      const parsed = await parseRosterFile(file);
      if (!parsed.length) throw new Error("We couldn't find any rows. Use two columns: Name and Mobile.");
      if (parsed.length > MAX_UPLOAD_ROWS) throw new Error(`That file has ${parsed.length} rows. Upload up to ${MAX_UPLOAD_ROWS} at a time.`);
      setRows(parsed);
      setFileName(file.name);
    } catch (e) {
      setResult({ status: "error", message: e instanceof Error ? e.message : "We couldn't read that file." });
    }
  }

  function submit() {
    start(async () => {
      const outcome = await importRoster(rows, attested);
      setResult(outcome);
      if (outcome.status === "saved") {
        setRows([]);
        setAttested(false);
        if (input.current) input.current.value = "";
      }
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-line-strong px-4 py-8 text-center transition-colors hover:border-primary-500 hover:bg-primary-50/40">
        <FileSpreadsheet aria-hidden className="size-8 text-primary-600" />
        <span className="font-semibold">Choose an Excel or CSV file</span>
        <span className="text-sm text-ink-muted">Two columns: Name and Mobile. Up to {MAX_UPLOAD_ROWS.toLocaleString("en-IN")} rows.</span>
        <input
          ref={input}
          type="file"
          accept=".xlsx,.csv,.tsv,.txt"
          className="sr-only"
          onChange={(e) => void onFile(e.target.files?.[0])}
        />
      </label>

      {rows.length > 0 && (
        <div className="rounded-2xl border border-line">
          <p className="border-b border-line px-4 py-3 text-sm">
            <strong>{fileName}</strong>: {rows.length} rows, {valid} with a valid mobile number
            {rows.length - valid > 0 && <span className="text-danger-600">, {rows.length - valid} will be skipped</span>}
          </p>
          <ul className="max-h-56 divide-y divide-line overflow-y-auto text-sm">
            {rows.slice(0, 8).map((r, i) => (
              <li key={i} className="flex justify-between gap-3 px-4 py-2">
                <span className="truncate">{r.name || "(no name)"}</span>
                <span className={normalizeIndianMobile(r.phone) ? "text-ink-muted" : "text-danger-600"}>
                  {normalizeIndianMobile(r.phone) ?? "invalid"}
                </span>
              </li>
            ))}
          </ul>
          {rows.length > 8 && <p className="border-t border-line px-4 py-2 text-xs text-ink-muted">…and {rows.length - 8} more</p>}
        </div>
      )}

      {rows.length > 0 && (
        <>
          <Attest checked={attested} onChange={setAttested} />
          <Button onClick={submit} disabled={!attested || valid === 0} loading={pending} icon={<Upload aria-hidden className="size-5" />}>
            Add {valid} members to the list
          </Button>
        </>
      )}

      {result.status === "error" && (
        <p role="alert" className="rounded-xl bg-danger-50 px-4 py-3 text-sm font-medium text-danger-700">
          {result.message}
        </p>
      )}
      {result.status === "saved" && (
        <p role="status" className="rounded-xl bg-success-50 px-4 py-3 text-sm font-medium text-success-700">
          Done: {result.message}.
        </p>
      )}
    </div>
  );
}

export function AddRosterEntryForm() {
  const [state, action, pending] = useActionState<ActionState, FormData>(addRosterEntry, { status: "idle" });
  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name">{(p) => <Input {...p} name="name" required maxLength={80} placeholder="Asha Rao" />}</Field>
        <Field label="Mobile">
          {(p) => <Input {...p} name="phone" type="tel" inputMode="tel" required placeholder="98765 43210" />}
        </Field>
      </div>
      <Attest />
      {state.status === "error" && (
        <p role="alert" className="rounded-xl bg-danger-50 px-4 py-3 text-sm font-medium text-danger-700">
          {state.message}
        </p>
      )}
      {state.status === "saved" && (
        <p role="status" className="rounded-xl bg-success-50 px-4 py-3 text-sm font-medium text-success-700">
          Added.
        </p>
      )}
      <Button type="submit" variant="secondary" loading={pending}>
        Add member
      </Button>
    </form>
  );
}
