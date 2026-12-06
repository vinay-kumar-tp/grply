"use client";

import { Check, Copy, QrCode } from "lucide-react";
import { useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function WhatsAppMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5" fill="currentColor">
      <path d="M12.04 2a9.9 9.9 0 0 0-8.5 14.97L2 22l5.17-1.5A9.9 9.9 0 1 0 12.04 2Zm0 18.1a8.2 8.2 0 0 1-4.18-1.15l-.3-.18-3.07.9.92-3-.2-.31a8.2 8.2 0 1 1 6.83 3.74Zm4.5-6.14c-.25-.12-1.46-.72-1.69-.8-.23-.08-.39-.12-.55.12-.17.25-.64.8-.78.96-.14.17-.29.19-.53.07a6.7 6.7 0 0 1-3.34-2.92c-.25-.43.25-.4.72-1.34.08-.16.04-.3-.02-.42l-.76-1.83c-.2-.48-.4-.41-.55-.42h-.47a.9.9 0 0 0-.66.31 2.77 2.77 0 0 0-.86 2.06 4.8 4.8 0 0 0 1 2.55 11 11 0 0 0 4.2 3.7c1.56.68 2.18.73 2.96.62.48-.07 1.46-.6 1.67-1.18.2-.58.2-1.08.14-1.18-.06-.1-.22-.17-.47-.29Z" />
    </svg>
  );
}

/** Invite link, code and QR, built for sharing into a society WhatsApp group. */
export function InviteCard({
  communityName,
  inviteUrl,
  inviteCode,
  qrSvg,
  isSample,
}: {
  communityName: string;
  inviteUrl: string;
  inviteCode: string;
  qrSvg: string;
  isSample: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [showQr, setShowQr] = useState(false);

  const message = `Hi neighbours! I've joined ${communityName} on GRPLY, where we can ask for help, find neighbours with the right skills, and keep good recommendations from getting lost in the group. Join here: ${inviteUrl}`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(message)}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section className="rounded-3xl border border-line bg-surface p-5 sm:p-6">
      <h2 className="text-lg font-bold">Invite neighbours</h2>
      <p className="mt-1 text-[15px] text-ink-muted">
        {isSample
          ? "This is how a real society shares GRPLY. In the demo, the link opens the same sample community."
          : "Share the link in your society's WhatsApp group, or put the QR code on the notice board."}
      </p>

      <div className="mt-4 flex items-center gap-2 rounded-2xl bg-paper p-2 pl-4">
        <p className="min-w-0 flex-1 truncate font-mono text-sm text-ink" title={inviteUrl}>
          {inviteUrl}
        </p>
        <Button
          variant="secondary"
          size="sm"
          onClick={copy}
          icon={copied ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />}
        >
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <p aria-live="polite" className="sr-only">
        {copied ? "Invite link copied" : ""}
      </p>

      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(buttonVariants({ size: "md" }), "bg-[#1f8f4e] hover:bg-[#187a42] active:bg-[#136637]")}
        >
          <WhatsAppMark />
          Share on WhatsApp
        </a>
        <Button
          variant="secondary"
          onClick={() => setShowQr((value) => !value)}
          aria-expanded={showQr}
          icon={<QrCode aria-hidden className="size-4" />}
        >
          {showQr ? "Hide QR code" : "Show QR code"}
        </Button>
      </div>

      {showQr && (
        <div className="animate-fade-up mt-4 flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line-strong p-5 text-center">
          <div
            className="size-48 rounded-xl bg-white p-2 [&>svg]:size-full"
            role="img"
            aria-label={`QR code for joining ${communityName}`}
            dangerouslySetInnerHTML={{ __html: qrSvg }}
          />
          <p className="text-sm text-ink-muted">
            Scan to join <span className="font-semibold text-ink">{communityName}</span>
          </p>
        </div>
      )}

      <p className="mt-4 text-sm text-ink-muted">
        Invite code <span className="ml-1 rounded-md bg-sunken px-2 py-0.5 font-mono font-semibold tracking-wider text-ink">{inviteCode}</span>
      </p>
    </section>
  );
}
