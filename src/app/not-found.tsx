import { MapPinOff } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-10">
      <Logo className="mb-8 self-center" />
      <EmptyState
        icon={MapPinOff}
        title="We couldn't find that page"
        action={<ButtonLink href="/home">Go to Home</ButtonLink>}
      >
        <p>The link may be old, or the post may have been removed by its author.</p>
      </EmptyState>
    </div>
  );
}
