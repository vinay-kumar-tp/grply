import type { Metadata } from "next";
import { Building2, Inbox, MessageCirclePlus, Send } from "lucide-react";
import type { ReactNode } from "react";
import { Logo } from "@/components/brand/logo";
import { PersonCard } from "@/components/domain/person-card";
import { RequestCard } from "@/components/domain/request-card";
import { Avatar } from "@/components/ui/avatar";
import { CommunityBadge, ContextChip, SampleBadge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { OfferingChip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Input, Textarea } from "@/components/ui/field";
import { SearchBar } from "@/components/ui/search-bar";
import { PersonCardSkeleton, RequestCardSkeleton } from "@/components/ui/skeleton";
import { BottomNavView } from "@/components/shell/bottom-nav";
import { SideRailView } from "@/components/shell/side-rail";
import { ChipPickerDemo } from "./chip-picker-demo";

export const metadata: Metadata = {
  title: "Design system",
  robots: { index: false, follow: false },
};

const palette = [
  { name: "Peacock teal", token: "primary-600", hex: "#13666B", use: "Actions, identity, active nav", className: "bg-primary-600 text-white" },
  { name: "Teal tint", token: "primary-50", hex: "#EDF7F6", use: "Selected states, context chips", className: "bg-primary-50 text-primary-900" },
  { name: "Marigold", token: "marigold-300", hex: "#FBC04F", use: "Sparing accent: solved, highlights", className: "bg-marigold-300 text-ink" },
  { name: "Paper", token: "paper", hex: "#FAF7F2", use: "App background", className: "bg-paper text-ink border border-line" },
  { name: "Surface", token: "surface", hex: "#FFFFFF", use: "Cards, sheets, inputs", className: "bg-surface text-ink border border-line" },
  { name: "Ink", token: "ink", hex: "#1B1A17", use: "Headings and body text", className: "bg-ink text-white" },
  { name: "Ink muted", token: "ink-muted", hex: "#5C574F", use: "Secondary text (6.7:1)", className: "bg-ink-muted text-white" },
  { name: "Danger", token: "danger-600", hex: "#B42318", use: "Errors and destructive actions", className: "bg-danger-600 text-white" },
];

const typeScale = [
  { label: "Display · Jakarta 800 · 36/40", className: "font-display text-3xl font-extrabold tracking-tight", sample: "Ask your community" },
  { label: "Title · Jakarta 800 · 28", className: "font-display text-2xl font-extrabold tracking-tight", sample: "Home" },
  { label: "Heading · Jakarta 700 · 17–18", className: "font-display text-lg font-bold", sample: "Maths tutor for Class 10 near Jayanagar" },
  { label: "Body · Inter 400 · 16", className: "text-base leading-relaxed", sample: "My daughter needs help with algebra twice a week, evenings after 6." },
  { label: "Small · Inter 500 · 14", className: "text-sm font-medium text-ink-muted", sample: "Asha Krishnan · 2h ago" },
  { label: "Caption · Inter 600 · 12", className: "text-xs font-semibold uppercase tracking-wider text-ink-subtle", sample: "Step 1" },
];

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="border-t border-line py-10">
      <div className="mb-6">
        <h2 className="text-xl font-extrabold tracking-tight">{title}</h2>
        {note && <p className="mt-1 max-w-2xl text-[15px] text-ink-muted">{note}</p>}
      </div>
      {children}
    </section>
  );
}

function Label({ children }: { children: ReactNode }) {
  return <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-ink-subtle">{children}</p>;
}

export default function DesignPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 md:px-8 md:py-14">
      <header className="mb-10">
        <Logo />
        <h1 className="mt-6 text-3xl font-extrabold tracking-tight md:text-4xl">Design foundation</h1>
        <p className="mt-3 max-w-2xl text-lg leading-relaxed text-ink-muted">
          A warm, capable neighbour: calm, trustworthy, a little joyful. Teal carries actions, marigold
          is used sparingly, and borders do the work shadows usually do.
        </p>
        <p className="mt-4 inline-flex items-center gap-2 text-sm text-ink-muted">
          <SampleBadge /> Every person, request and community on this page is sample content.
        </p>
      </header>

      <Section title="Colour" note="All text pairings meet WCAG AA. Teal on white is 7:1; muted ink on paper is 6.7:1.">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {palette.map((swatch) => (
            <div key={swatch.token} className="overflow-hidden rounded-2xl border border-line bg-surface">
              <div className={`flex h-20 items-end p-3 text-sm font-semibold ${swatch.className}`}>{swatch.hex}</div>
              <div className="p-3">
                <p className="text-sm font-bold">{swatch.name}</p>
                <p className="text-xs text-ink-subtle">{swatch.token}</p>
                <p className="mt-1 text-xs text-ink-muted">{swatch.use}</p>
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Typography" note="Plus Jakarta Sans for headings, Inter for reading. Inputs never go below 16px, so phones don't zoom.">
        <div className="flex flex-col divide-y divide-line rounded-2xl border border-line bg-surface">
          {typeScale.map((row) => (
            <div key={row.label} className="flex flex-col gap-1 p-4 sm:flex-row sm:items-baseline sm:gap-6">
              <p className="w-56 shrink-0 text-xs text-ink-subtle">{row.label}</p>
              <p className={row.className}>{row.sample}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Buttons" note="Pill-shaped, at least 44px tall. One primary action per screen.">
        <div className="flex flex-col gap-6">
          <div>
            <Label>Variants</Label>
            <div className="flex flex-wrap items-center gap-3">
              <Button icon={<Send aria-hidden className="size-4" />}>Post request</Button>
              <Button variant="secondary">Share to WhatsApp</Button>
              <Button variant="soft">Request to connect</Button>
              <Button variant="ghost">Cancel</Button>
              <Button variant="danger">Leave community</Button>
            </div>
          </div>
          <div>
            <Label>Sizes and states</Label>
            <div className="flex flex-wrap items-center gap-3">
              <Button size="lg">Large · 48px</Button>
              <Button>Medium · 44px</Button>
              <Button size="sm">Small · 36px</Button>
              <Button loading>Posting</Button>
              <Button disabled>Disabled</Button>
              <Button variant="secondary" size="icon" aria-label="New request">
                <MessageCirclePlus aria-hidden className="size-5" />
              </Button>
            </div>
          </div>
        </div>
      </Section>

      <Section title="Inputs and search">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="flex flex-col gap-5">
            <Field label="What do you need?" hint="One line is enough, e.g. “Plumber for a leaking tap”.">
              {(props) => <Input {...props} placeholder="Describe what you need…" />}
            </Field>
            <Field label="Phone number" error="Enter a 10-digit mobile number, like 98450 12345.">
              {(props) => <Input {...props} defaultValue="98450 123" inputMode="tel" />}
            </Field>
            <Field label="Community" hint="You can only post in communities you've joined.">
              {(props) => <Input {...props} defaultValue="Banyan Grove Apartments" disabled />}
            </Field>
          </div>
          <div className="flex flex-col gap-5">
            <Field label="Details" optional>
              {(props) => <Textarea {...props} placeholder="Timings, area, budget in ₹, anything that helps…" />}
            </Field>
            <div>
              <Label>Search bar</Label>
              <SearchBar label="Search GRPLY" placeholder="Search people, skills, answers…" defaultValue="maths tutor" />
            </div>
          </div>
        </div>
      </Section>

      <Section title="Chips and badges" note="Offering chips say what kind of thing it is. Context chips say why someone is relevant, and are always facts or clearly-labelled opinions. There are no scores and no ‘verified’ badges.">
        <div className="flex flex-col gap-6">
          <div>
            <Label>Offering chips</Label>
            <div className="flex flex-wrap gap-2">
              <OfferingChip kind="service" label="Maths tutoring" highlighted />
              <OfferingChip kind="service" label="Logo & poster design" />
              <OfferingChip kind="skill" label="Carnatic vocals" />
              <OfferingChip kind="product" label="Homemade mango pickle" />
              <OfferingChip kind="interest" label="Weekend cycling" />
            </div>
          </div>
          <div>
            <Label>Picker (tap to select)</Label>
            <ChipPickerDemo />
          </div>
          <div>
            <Label>Context, community, status, sample</Label>
            <div className="flex flex-wrap items-center gap-2">
              <ContextChip type="community">Both in Banyan Grove</ContextChip>
              <ContextChip type="interest">Also into photography</ContextChip>
              <ContextChip type="recommended">Recommended by Priya S.</ContextChip>
              <ContextChip type="helped">Helped 3 neighbours</ContextChip>
              <CommunityBadge name="Banyan Grove Apartments" />
              <StatusBadge status="open" />
              <StatusBadge status="solved" />
              <SampleBadge />
            </div>
          </div>
          <div>
            <Label>Avatars (initials when there is no photo)</Label>
            <div className="flex items-end gap-3">
              <Avatar name="Asha Krishnan" size="sm" />
              <Avatar name="Farhan Ahmed" size="md" />
              <Avatar name="Lakshmi Raghavan" size="lg" />
              <Avatar name="Gurpreet Singh" size="xl" />
            </div>
          </div>
        </div>
      </Section>

      <Section title="Cards">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-4">
            <Label>Request cards</Label>
            <RequestCard
              isSample
              category="tutors"
              status="open"
              title="Maths tutor for Class 10 CBSE near Jayanagar"
              excerpt="My daughter needs help with algebra twice a week, evenings after 6. Budget around ₹800 a session."
              author={{ name: "Asha Krishnan" }}
              postedAgo="2h ago"
              replyCount={3}
            />
            <RequestCard
              isSample
              category="home-repair"
              status="solved"
              title="Reliable AC servicing before summer?"
              excerpt="Two split ACs, 1.5 ton. Last time the technician didn't clean the outdoor unit properly."
              author={{ name: "Farhan Ahmed" }}
              postedAgo="Yesterday"
              replyCount={5}
            />
          </div>
          <div className="flex flex-col gap-4">
            <Label>Person cards</Label>
            <PersonCard
              isSample
              name="Lakshmi Raghavan"
              headline="Retired maths teacher · C block"
              offerings={[
                { kind: "service", label: "Maths tutoring", highlighted: true },
                { kind: "skill", label: "Carnatic vocals" },
                { kind: "interest", label: "Gardening" },
              ]}
              context={[
                { type: "community", label: "Both in Banyan Grove" },
                { type: "helped", label: "Helped 3 neighbours" },
              ]}
            />
            <PersonCard
              isSample
              name="Arjun Menon"
              headline="Freelance product designer"
              offerings={[
                { kind: "service", label: "Logo & poster design" },
                { kind: "product", label: "Activa 2019, for sale" },
                { kind: "interest", label: "Photography" },
              ]}
              context={[{ type: "recommended", label: "Recommended by Priya S." }]}
              community="Bengaluru Two-Wheeler Exchange"
            />
          </div>
        </div>
      </Section>

      <Section title="Navigation" note="Phones get a bottom bar with Ask raised in the middle. Tablets get a compact rail; desktops a full rail with labels.">
        <div className="grid items-start gap-6 lg:grid-cols-[320px_1fr]">
          <div>
            <Label>Mobile · bottom bar</Label>
            <div className="overflow-hidden rounded-3xl border border-line bg-paper pt-10">
              <BottomNavView current="/home" preview />
            </div>
          </div>
          <div>
            <Label>Desktop · side rail</Label>
            <div className="flex overflow-hidden rounded-3xl border border-line bg-paper">
              <SideRailView current="/find" preview className="flex" />
              <div className="flex-1 p-6">
                <div className="h-6 w-32 rounded-md bg-sunken" />
                <div className="mt-3 h-4 w-56 rounded-md bg-sunken" />
                <div className="mt-6 h-24 rounded-2xl border border-line bg-surface" />
                <div className="mt-3 h-24 rounded-2xl border border-line bg-surface" />
              </div>
            </div>
          </div>
        </div>
      </Section>

      <Section title="Empty and loading states" note="Every list has a designed empty state that says what will appear and what to do next, and skeletons that match the real layout.">
        <div className="grid gap-4 md:grid-cols-2">
          <EmptyState icon={Inbox} title="No requests yet" action={<Button>Ask the first question</Button>}>
            <p>Your neighbours haven&apos;t asked anything here yet. Be the first; it takes under a minute.</p>
          </EmptyState>
          <EmptyState icon={Building2} title="You haven't joined a community yet">
            <p>Open the invite link your society shared on WhatsApp.</p>
          </EmptyState>
          <RequestCardSkeleton />
          <PersonCardSkeleton />
        </div>
      </Section>
    </div>
  );
}
