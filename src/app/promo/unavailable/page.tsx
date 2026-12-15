import type { Metadata } from "next";
import { AlertTriangle } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "Promotion unavailable" };

export default function PromoUnavailablePage() {
  return (
    <main className="mx-auto max-w-xl px-4 py-16">
      <EmptyState
        icon={AlertTriangle}
        tone="danger"
        title="This promotion link is unavailable"
        action={<ButtonLink href="/home">Back to Home</ButtonLink>}
      >
        <p>The promotion may have ended, been paused, or its destination link is no longer valid.</p>
      </EmptyState>
    </main>
  );
}
