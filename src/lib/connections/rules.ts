/**
 * Connection request rules shared by the app and its tests. The database
 * enforces the same rules (send_connection_request and friends); these give
 * people a clear message before a round trip, and turn database refusals into
 * plain language. Dependency-free so node tests can import it.
 */
import { hasContactInfo } from "../requests/contact.ts";

export const NOTE_LIMIT = 280;

/** Where the viewer stands with one other person. */
export type ConnectionState =
  | { kind: "none" }
  | { kind: "requested"; requestId: string }
  | { kind: "incoming"; requestId: string }
  | { kind: "connected"; requestId: string; since: string }
  | { kind: "blocked" };

export function cleanNote(raw: string): string {
  return raw.replace(/\r\n/g, "\n").trim();
}

/** Why a note can't be sent, or null when it's fine. Notes are optional. */
export function noteError(note: string): string | null {
  if (note.length > NOTE_LIMIT) return `Keep it under ${NOTE_LIMIT} characters.`;
  if (hasContactInfo(note)) {
    return "Please leave out phone numbers and email addresses. Contact details are shared only after they accept, and only if they choose to.";
  }
  return null;
}

export const REFUSALS = [
  "not_signed_in",
  "self",
  "note_too_long",
  "note_contact",
  "not_available",
  "try_later",
  "daily_limit",
  "not_found",
  "not_pending",
] as const;
export type Refusal = (typeof REFUSALS)[number];

/** The refusal code in a database error message, if it's one of ours. */
export function refusalFrom(message: string | undefined | null): Refusal | null {
  if (!message) return null;
  return REFUSALS.find((code) => new RegExp(`(^|\\W)${code}(\\W|$)`).test(message)) ?? null;
}

/**
 * Plain-language messages. "not_available" and "try_later" deliberately read
 * the same to the sender, so nobody can tell a block from a recent "no".
 */
export function refusalMessage(code: Refusal | null, name = "this member"): string {
  switch (code) {
    case "not_signed_in":
      return "Your session has ended. Please sign in again.";
    case "self":
      return "That's you!";
    case "note_too_long":
      return `Keep your note under ${NOTE_LIMIT} characters.`;
    case "note_contact":
      return "Please leave out phone numbers and email addresses. Contact details are shared only after they accept, and only if they choose to.";
    case "not_available":
    case "try_later":
      return `You can't send a request to ${name} right now.`;
    case "daily_limit":
      return "You've sent a lot of requests today. Please try again tomorrow.";
    case "not_found":
      return "This request isn't available any more.";
    case "not_pending":
      return "This request has already been answered or withdrawn.";
    default:
      return "Something went wrong. Please try again.";
  }
}

export type ContactMethod = "whatsapp" | "phone" | "email";

/** Digits for an international number: Indian 10-digit and 0-prefixed numbers get +91. */
function internationalDigits(value: string): string | null {
  const digits = value.replace(/\D/g, "");
  if (/^[6-9]\d{9}$/.test(digits)) return `91${digits}`;
  if (/^0[6-9]\d{9}$/.test(digits)) return `91${digits.slice(1)}`;
  if (/^\d{8,15}$/.test(digits)) return digits;
  return null;
}

/** A link that opens the contact (WhatsApp chat, phone dialler, email), or null if it can't. */
export function contactLink(method: ContactMethod, value: string): { href: string; label: string } | null {
  if (method === "email") {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim())
      ? { href: `mailto:${value.trim()}`, label: "Send an email" }
      : null;
  }
  const digits = internationalDigits(value);
  if (!digits) return null;
  return method === "whatsapp"
    ? { href: `https://wa.me/${digits}`, label: "Open WhatsApp" }
    : { href: `tel:+${digits}`, label: "Call" };
}
