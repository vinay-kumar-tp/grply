"use client";

import { CloudOff, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export default function AppError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <EmptyState
      icon={CloudOff}
      tone="danger"
      title="That didn't load"
      action={
        <Button onClick={() => retry()} icon={<RotateCw aria-hidden className="size-4" />}>
          Try again
        </Button>
      }
    >
      <p>Check your internet connection and try again.</p>
    </EmptyState>
  );
}
