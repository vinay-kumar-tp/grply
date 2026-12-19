import { Building2, FlaskConical, MessageCircle, Search, Share2 } from "lucide-react";
import { DEMO_INVITE_CODE } from "@/lib/demo";
import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { PersonCard } from "@/components/domain/person-card";
import { RequestCard } from "@/components/domain/request-card";
import { ButtonLink } from "@/components/ui/button";
import { LegalLinks } from "@/components/legal/legal-page";

const steps = [
  {
    icon: MessageCircle,
    title: "Ask once",
    body: "Post what you need. If a neighbour already answered it, you'll see that first.",
  },
  {
    icon: Search,
    title: "Find the right neighbour",
    body: "Search a skill or service and see who in your society offers it.",
  },
  {
    icon: Share2,
    title: "Share back to WhatsApp",
    body: "Send any request or answer to your group in one tap. GRPLY works alongside it.",
  },
];

export default function LandingPage() {
  const privateDemo = process.env.GRPLY_PRIVATE_DEMO === "true";
  return (
    <div className="min-h-dvh overflow-x-clip">
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 md:h-20 md:px-8">
        <Link href="/" className="rounded-xl">
          <Logo />
        </Link>
        {!privateDemo && (
          <nav className="flex items-center gap-1">
            <ButtonLink href="/sign-in?next=/business" variant="ghost" size="sm" icon={<Building2 aria-hidden className="size-4" />}>
              For businesses
            </ButtonLink>
            <ButtonLink href="/sign-in" variant="ghost" size="sm">
              Sign in
            </ButtonLink>
          </nav>
        )}
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-16 pt-8 md:grid-cols-[1.05fr_1fr] md:px-8 md:pb-24 md:pt-16">
          <div className="animate-fade-up">
            <p className="inline-flex items-center gap-2 rounded-full bg-surface px-3 py-1.5 text-sm font-medium text-ink-muted shadow-soft">
              <span aria-hidden className="size-2 rounded-full bg-marigold-400" />
              Piloting with Bengaluru residential communities
            </p>
            <h1 className="mt-6 text-[2.5rem] leading-[1.08] font-extrabold tracking-tight text-ink sm:text-4xl md:text-[3.5rem] md:leading-[1.04]">
              Your neighbours already know someone good.
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-muted">
              GRPLY keeps your society&apos;s requests, recommendations and the people who can help in one
              place, so nobody has to ask the same question twice on WhatsApp.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href={`/j/${DEMO_INVITE_CODE}`} size="lg" icon={<FlaskConical aria-hidden className="size-5" />}>
                {privateDemo ? "Explore a sample community" : "Try the demo"}
              </ButtonLink>
              <ButtonLink href={privateDemo ? "/community/new" : "/sign-in"} variant="secondary" size="lg">
                {privateDemo ? "Create a demo community" : "Sign in"}
              </ButtonLink>
            </div>
            <p className="mt-4 text-sm text-ink-muted">
              {privateDemo
                ? "Explore sample communities or create your own private demo, without a sign-in code."
                : "The demo opens a sample society as a guest, with no sign-up. Got a real invite? Open the link your society shared on WhatsApp."}
            </p>
          </div>

          {/* Product preview built from real components, clearly marked as sample. */}
          <div aria-label="Preview of GRPLY with sample content" className="relative mx-auto w-full max-w-md">
            <div aria-hidden className="absolute -inset-6 -z-10 rounded-[2.5rem] bg-primary-100/60 blur-2xl" />
            <div className="rotate-[-1.5deg] rounded-3xl border border-line bg-paper p-3 shadow-soft">
              <RequestCard
                isSample
                category="tutors"
                status="open"
                title="Maths tutor for Class 10 CBSE near Jayanagar"
                excerpt="My daughter needs help with algebra twice a week, evenings after 6."
                author={{ name: "Asha Krishnan" }}
                postedAgo="2h ago"
                replyCount={3}
              />
            </div>
            <div className="ml-6 mt-[-0.75rem] rotate-[1.5deg] rounded-3xl border border-line bg-paper p-3 shadow-soft md:ml-12">
              <PersonCard
                isSample
                name="Lakshmi Raghavan"
                headline="Retired maths teacher · C block"
                offerings={[
                  { kind: "service", label: "Maths tutoring", highlighted: true },
                  { kind: "interest", label: "Gardening" },
                ]}
                context={[{ type: "community", label: "Both in Banyan Grove" }]}
              />
            </div>
          </div>
        </section>

        <section className="border-t border-line bg-surface">
          <ol className="mx-auto grid max-w-6xl gap-8 px-4 py-14 md:grid-cols-3 md:px-8 md:py-20">
            {steps.map(({ icon: Icon, title, body }, index) => (
              <li key={title} className="flex gap-4">
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary-50 text-primary-600">
                  <Icon aria-hidden className="size-6" />
                </span>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-ink-subtle">Step {index + 1}</p>
                  <h2 className="mt-1 text-lg font-bold">{title}</h2>
                  <p className="mt-1 text-[15px] leading-relaxed text-ink-muted">{body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </main>

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-8 text-sm text-ink-subtle md:px-8">
        <span>GRPLY is an early pilot, made in Bengaluru. Cards above show sample content.</span>
        <LegalLinks />
      </footer>
    </div>
  );
}
