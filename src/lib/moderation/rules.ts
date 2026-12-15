/**
 * Reporting and moderation wording shared by the app and its tests. The
 * database (report_content and the moderation functions) enforces the rules;
 * this gives clear messages and the same checks before a round trip.
 * Dependency-free so node tests can import it.
 */
import { hasContactInfo } from "../requests/contact.ts";

export const REPORT_REASONS = [
  { value: "spam", label: "Spam or advertising" },
  { value: "harassment", label: "Harassment or abuse" },
  { value: "private_info", label: "Shares private or contact details" },
  { value: "scam", label: "Scam or unsafe" },
  { value: "inappropriate", label: "Inappropriate or offensive" },
  { value: "other", label: "Something else" },
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number]["value"];
export type ReportTarget = "request" | "reply" | "profile";

export const DETAILS_LIMIT = 500;

export function reasonLabel(value: string): string {
  return REPORT_REASONS.find((r) => r.value === value)?.label ?? "Something else";
}

export function isReason(value: unknown): value is ReportReason {
  return REPORT_REASONS.some((r) => r.value === value);
}

/** Why an optional explanation can't be sent, or null when it's fine. */
export function detailsError(details: string): string | null {
  if (details.length > DETAILS_LIMIT) return `Keep it under ${DETAILS_LIMIT} characters.`;
  if (hasContactInfo(details)) return "Please leave out phone numbers and email addresses.";
  return null;
}

const CODES = [
  "not_signed_in",
  "not_allowed",
  "not_found",
  "own",
  "bad_reason",
  "details_too_long",
  "details_contact",
  "already_reported",
  "report_limit",
  "not_open",
  "is_admin",
  "self",
] as const;
export type ModerationCode = (typeof CODES)[number];

export function moderationCode(message: string | undefined | null): ModerationCode | null {
  if (!message) return null;
  return CODES.find((code) => new RegExp(`(^|\\W)${code}(\\W|$)`).test(message)) ?? null;
}

export function moderationMessage(code: ModerationCode | null): string {
  switch (code) {
    case "not_signed_in":
      return "Your session has ended. Please sign in again.";
    case "not_allowed":
      return "Reporting isn't available here.";
    case "not_found":
      return "This isn't available any more.";
    case "own":
      return "You can't report your own post or profile.";
    case "bad_reason":
      return "Please choose a reason.";
    case "details_too_long":
      return `Keep it under ${DETAILS_LIMIT} characters.`;
    case "details_contact":
      return "Please leave out phone numbers and email addresses.";
    case "already_reported":
      return "You've already reported this. The community admins will look at it.";
    case "report_limit":
      return "You've sent a lot of reports today. Please try again tomorrow.";
    case "not_open":
      return "This report was already closed.";
    case "is_admin":
      return "Admins can't remove other admins. Please contact the GRPLY team.";
    case "self":
      return "You can't remove yourself here.";
    default:
      return "Something went wrong. Please try again.";
  }
}
