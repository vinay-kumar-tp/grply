/**
 * Connection request rules shared by the app and its tests. The database
 * enforces the same rules (send_connection_request and friends); these give
 * people a clear message before a round trip, and turn database refusals into
 * plain language. Dependency-free so node tests can import it.
 */
import { hasContactInfo } from "../requests/contact.ts";
import { shortDate } from "../format.ts";

export const NOTE_LIMIT = 280;

/** Where the viewer stands with one other person. */
export type ConnectionState =
  | { kind: "none" }
  | { kind: "requested"; requestId: string }
  | { kind: "incoming"; requestId: string }
  | { kind: "connected"; requestId: string; since: string }
  /** They removed the connection recently: you can ask again after `until`. */
  | { kind: "cooldown"; until: string }
  /** They declined recently, or you've asked them often: you can ask again after `until`. */
  | { kind: "wait"; until: string }
  /** You've sent a lot of requests today: try again later (no exact time shown). */
  | { kind: "limited" }
  | { kind: "blocked" };

/** How long someone who was removed (or declined) waits before asking again. */
export const COOLDOWN_DAYS = 30;
/** Mirrors send_connection_request: requests to one person per 30 days, and new requests per day. */
export const PAIR_LIMIT = 3;
export const DAILY_LIMIT = 20;

const DAY_MS = 24 * 3600 * 1000;

export type SentRequest = { status: string; createdAt: string; respondedAt: string | null };

/**
 * When the viewer may next ask one person, from requests the viewer sent them
 * (their own rows, so nothing about the other person is revealed). Mirrors
 * the database: no new request for 30 days after a decline, and at most
 * PAIR_LIMIT requests in any 30 days. Null when nothing is in the way.
 */
export function nextRequestAllowed(sent: SentRequest[], now = Date.now()): string | null {
  const windowStart = now - COOLDOWN_DAYS * DAY_MS;
  let until = 0;
  for (const r of sent) {
    const answered = r.respondedAt ? Date.parse(r.respondedAt) : NaN;
    if (r.status === "declined" && answered > windowStart) until = Math.max(until, answered + COOLDOWN_DAYS * DAY_MS);
  }
  const recent = sent
    .map((r) => Date.parse(r.createdAt))
    .filter((t) => t > windowStart)
    .sort((a, b) => a - b);
  // Fewer than PAIR_LIMIT may remain in the window: wait for the oldest extra ones to age out.
  if (recent.length >= PAIR_LIMIT) until = Math.max(until, recent[recent.length - PAIR_LIMIT] + COOLDOWN_DAYS * DAY_MS);
  return until > now ? new Date(until).toISOString() : null;
}

/** Plain explanation for a request that can't be sent right now. Never mentions blocks. */
export function unavailableText(state: ConnectionState): string {
  if (state.kind === "cooldown" || state.kind === "wait") return `You can request a connection after ${shortDate(state.until)}.`;
  if (state.kind === "limited") return "Connection requests are temporarily unavailable. Try again later.";
  return "";
}

/**
 * Whether "Why connect?" belongs on a profile: only when the viewer can send
 * a request right now (a discoverable person with nothing between them), or
 * when the other person has asked and the viewer can answer.
 */
export function invitesConnection(state: ConnectionState, discoverable: boolean): boolean {
  return state.kind === "incoming" || (state.kind === "none" && discoverable);
}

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
  "not_connected",
  "bad_context",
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
    case "not_connected":
      return "You're not connected any more.";
    case "bad_context":
      return "You can't connect from this reply. Try from their profile instead.";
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
