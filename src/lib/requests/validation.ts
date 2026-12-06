import { isCategorySlug, type CategorySlug } from "@/lib/categories";
import { hasContactInfo } from "./contact";

export { hasContactInfo };

/** Limits shared by the Ask form, the server action and the database. */
export const REQUEST_LIMITS = {
  titleMin: 8,
  titleMax: 120,
  bodyMin: 20,
  bodyMax: 2000,
} as const;

export type RequestInput = { title: string; body: string; category: string };
export type RequestField = "title" | "body" | "category";
export type RequestErrors = Partial<Record<RequestField, string>>;

/** Collapse runs of spaces in the title; keep line breaks in the description. */
export function cleanRequestInput(input: RequestInput): { title: string; body: string; category: string } {
  return {
    title: String(input.title ?? "").replace(/\s+/g, " ").trim(),
    body: String(input.body ?? "")
      .replace(/\r\n/g, "\n")
      .replace(/[ \t]+/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim(),
    category: String(input.category ?? ""),
  };
}

const CONTACT_MESSAGE =
  "Please remove phone numbers and email addresses. Neighbours reply here, and contact details stay private.";

export function validateRequest(input: RequestInput): RequestErrors {
  const { title, body, category } = cleanRequestInput(input);
  const errors: RequestErrors = {};

  if (!title) errors.title = "Add a short title so neighbours know what you need.";
  else if (title.length < REQUEST_LIMITS.titleMin)
    errors.title = `A little more detail, please (at least ${REQUEST_LIMITS.titleMin} characters).`;
  else if (title.length > REQUEST_LIMITS.titleMax)
    errors.title = `Keep the title under ${REQUEST_LIMITS.titleMax} characters. Put the rest in the description.`;
  else if (hasContactInfo(title)) errors.title = CONTACT_MESSAGE;

  if (!body) errors.body = "Describe what you need: when, where, and anything that helps.";
  else if (body.length < REQUEST_LIMITS.bodyMin)
    errors.body = `Add a bit more so neighbours can help (at least ${REQUEST_LIMITS.bodyMin} characters).`;
  else if (body.length > REQUEST_LIMITS.bodyMax)
    errors.body = `That's a bit long. Keep it under ${REQUEST_LIMITS.bodyMax} characters.`;
  else if (hasContactInfo(body)) errors.body = CONTACT_MESSAGE;

  if (!isCategorySlug(category)) errors.category = "Pick the topic that fits best.";

  return errors;
}

export const isValidRequest = (input: RequestInput) => Object.keys(validateRequest(input)).length === 0;

export type { CategorySlug };
