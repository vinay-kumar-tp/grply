import { AlertTriangle, Mail } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/brand/logo";

/**
 * Founder decisions that are not made yet. Shown as visible placeholders, never
 * invented. Listed in docs/PILOT.md so they get filled in before launch.
 */
export const TBC = {
  organisation: "[Organisation name: to be confirmed]",
  updated: "[Date: to be confirmed]",
  retention: "[How long we keep information after the pilot: to be confirmed]",
  minimumAge: "[Minimum age: to be confirmed]",
  hosting: "[Hosting region and providers: to be confirmed]",
} as const;

/** The team's contact for privacy questions, from NEXT_PUBLIC_PRIVACY_CONTACT. Never made up. */
export function privacyContact(): string | null {
  const value = (process.env.NEXT_PUBLIC_PRIVACY_CONTACT ?? "").trim();
  return value.length > 0 ? value : null;
}

export function ContactBlock() {
  const contact = privacyContact();
  if (!contact) {
    return (
      <p className="flex items-start gap-2 rounded-2xl border border-dashed border-marigold-500 bg-marigold-50 px-4 py-3 text-[15px] text-marigold-800">
        <AlertTriangle aria-hidden className="mt-0.5 size-5 shrink-0" />
        Contact details will be added before launch.
      </p>
    );
  }
  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact);
  return (
    <p className="flex items-start gap-2 rounded-2xl bg-primary-50 px-4 py-3 text-[15px] text-primary-900">
      <Mail aria-hidden className="mt-0.5 size-5 shrink-0" />
      <span>
        Contact the GRPLY team:{" "}
        {isEmail ? (
          <a href={`mailto:${contact}`} className="font-semibold underline">
            {contact}
          </a>
        ) : (
          <span className="font-semibold">{contact}</span>
        )}
      </span>
    </p>
  );
}

export function LegalPage({
  title,
  intro,
  other,
  children,
}: {
  title: string;
  intro: ReactNode;
  other: { href: "/privacy" | "/terms"; label: string };
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4 md:h-20 md:px-8">
        <Link href="/" className="rounded-xl" aria-label="GRPLY home">
          <Logo />
        </Link>
        <Link href={other.href} className="text-sm font-semibold text-primary-700 hover:underline">
          {other.label}
        </Link>
      </header>
      <main id="main" className="mx-auto max-w-3xl px-4 pb-16 pt-4 md:px-8">
        <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">{title}</h1>
        <p className="mt-2 text-sm text-ink-subtle">
          {TBC.organisation} · Last updated {TBC.updated}
        </p>
        <div className="mt-5 text-[17px] leading-relaxed text-ink-muted">{intro}</div>
        <div className="mt-8 flex flex-col gap-8">{children}</div>
      </main>
    </div>
  );
}

export function LegalSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="text-xl font-bold text-ink">
        {title}
      </h2>
      <div className="mt-2 flex flex-col gap-3 text-[15px] leading-relaxed text-ink-muted [&_li]:ml-5 [&_li]:list-disc [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-1.5">
        {children}
      </div>
    </section>
  );
}

/** Small "Privacy · Terms" links for footers and forms. */
export function LegalLinks({ className }: { className?: string }) {
  return (
    <span className={className}>
      <Link href="/privacy" className="underline hover:text-ink">
        Privacy notice
      </Link>
      {" · "}
      <Link href="/terms" className="underline hover:text-ink">
        Terms
      </Link>
    </span>
  );
}
