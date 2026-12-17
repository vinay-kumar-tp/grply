import { ExternalLink, LockKeyhole, Mail, MessageCircle, Phone } from "lucide-react";
import Link from "next/link";
import { contactLink, type ContactMethod } from "@/lib/connections/rules";
import { cn } from "@/lib/utils";

const methods: Record<ContactMethod, { label: string; icon: typeof Phone }> = {
  whatsapp: { label: "WhatsApp", icon: MessageCircle },
  phone: { label: "Phone", icon: Phone },
  email: { label: "Email", icon: Mail },
};

/**
 * What a connection chose to share, fetched through connection_contacts()
 * (re-checked on every request). Nothing shared: a friendly explanation.
 */
export function SharedContact({
  contact,
  name,
  isSample = false,
  crossCommunity = false,
  className,
}: {
  contact: { method: ContactMethod; value: string } | null;
  name: string;
  isSample?: boolean;
  crossCommunity?: boolean;
  className?: string;
}) {
  const firstName = name.split(" ")[0];

  if (isSample) {
    return (
      <p className={cn("rounded-xl border border-dashed border-marigold-500 bg-marigold-50 px-3.5 py-2.5 text-sm text-marigold-800", className)}>
        Sample neighbours have no real contact details. In your own community, this is where a connection&apos;s
        WhatsApp, phone or email appears, if they chose to share it.
      </p>
    );
  }

  if (!contact) {
    return (
      <p className={cn("flex items-start gap-2 rounded-xl bg-paper px-3.5 py-2.5 text-sm text-ink-muted", className)}>
        <LockKeyhole aria-hidden className="mt-0.5 size-4 shrink-0" />
        <span>
          {crossCommunity ? "WhatsApp not shared." : `${firstName} hasn't shared a contact method with connections yet.`}
        </span>
      </p>
    );
  }

  const { label, icon: Icon } = methods[contact.method];
  const link = contactLink(contact.method, contact.value);
  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-3 rounded-xl bg-success-50 px-3.5 py-2.5", className)}>
      <p className="flex min-w-0 items-center gap-2 text-sm text-ink">
        <Icon aria-hidden className="size-4 shrink-0 text-success-700" />
        <span className="font-semibold">{label}</span>
        <span className="truncate">{contact.value}</span>
      </p>
      {link && (
        <Link
          href={link.href}
          {...(contact.method === "whatsapp" ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-surface px-3.5 text-sm font-semibold text-success-700 hover:bg-white"
        >
          {link.label}
          {contact.method === "whatsapp" && <ExternalLink aria-hidden className="size-3.5" />}
        </Link>
      )}
    </div>
  );
}
