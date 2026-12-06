"use client";

import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";

/** "Got a code instead of a link?" Opens the same invite preview. */
export function JoinCodeForm() {
  const router = useRouter();
  const [error, setError] = useState<string>();

  return (
    <form
      className="flex flex-col gap-3 sm:flex-row sm:items-start"
      onSubmit={(event) => {
        event.preventDefault();
        const code = String(new FormData(event.currentTarget).get("code") ?? "")
          .replace(/[^a-z0-9]/gi, "")
          .toUpperCase();
        if (code.length < 6) {
          setError("Invite codes are 6 to 12 letters and numbers, like BANYAN24.");
          return;
        }
        setError(undefined);
        router.push(`/j/${code}`);
      }}
    >
      <Field label="Invite code" error={error} className="flex-1">
        {(props) => (
          <Input
            {...props}
            name="code"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={14}
            placeholder="e.g. BANYAN24"
            className="font-mono uppercase tracking-wider"
          />
        )}
      </Field>
      <Button type="submit" size="lg" className="sm:mt-[26px]" icon={<ArrowRight aria-hidden className="size-5" />}>
        Open invite
      </Button>
    </form>
  );
}
