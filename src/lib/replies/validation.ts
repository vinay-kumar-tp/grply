import { hasContactInfo } from "../requests/contact.ts";

export type ReplyKind = "answer" | "recommend" | "offer";
export type RecommendTarget = "member" | "outside";

export type ReplyInput = {
  kind: string;
  body: string;
  target?: string;
  recommendedUserId?: string;
  extName?: string;
  extTrade?: string;
  extArea?: string;
};

export type ReplyField = "kind" | "body" | "recommendedUserId" | "extName" | "extTrade" | "extArea";
export type ReplyErrors = Partial<Record<ReplyField, string>>;

export const REPLY_LIMITS = { bodyMin: 5, bodyMax: 2000, name: 80, trade: 80, area: 60 } as const;

const CONTACT =
  "Please leave out phone numbers and email addresses. The asker can ask you how to reach them.";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const clean = (value: unknown) => String(value ?? "").replace(/[ \t]+/g, " ").trim();

export function cleanReplyInput(input: ReplyInput) {
  return {
    kind: clean(input.kind) as ReplyKind,
    body: String(input.body ?? "").replace(/\r\n/g, "\n").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim(),
    target: (clean(input.target) === "outside" ? "outside" : "member") as RecommendTarget,
    recommendedUserId: clean(input.recommendedUserId),
    extName: clean(input.extName),
    extTrade: clean(input.extTrade),
    extArea: clean(input.extArea),
  };
}

const bodyPrompts: Record<ReplyKind, string> = {
  answer: "Share what you know: what worked, what to watch out for.",
  recommend: "Say why you recommend them, in a line or two.",
  offer: "Say how you can help, e.g. “I can come over on Saturday morning.”",
};

/** Rules for each reply type. Mirrors the database's checks, with friendlier words. */
export function validateReply(input: ReplyInput): ReplyErrors {
  const v = cleanReplyInput(input);
  const errors: ReplyErrors = {};

  if (!["answer", "recommend", "offer"].includes(v.kind)) {
    errors.kind = "Choose how you're helping: answer, recommend someone, or offer to help.";
    return errors;
  }

  if (v.body.length < REPLY_LIMITS.bodyMin) errors.body = bodyPrompts[v.kind];
  else if (v.body.length > REPLY_LIMITS.bodyMax) errors.body = `Keep it under ${REPLY_LIMITS.bodyMax} characters.`;
  else if (hasContactInfo(v.body)) errors.body = CONTACT;

  if (v.kind === "recommend") {
    if (v.target === "member") {
      if (!UUID.test(v.recommendedUserId)) errors.recommendedUserId = "Pick the neighbour you're recommending.";
    } else {
      if (v.extName.length < 2) errors.extName = "Add their name, e.g. “Suresh”.";
      else if (v.extName.length > REPLY_LIMITS.name) errors.extName = "That name is too long.";
      else if (hasContactInfo(v.extName)) errors.extName = CONTACT;

      if (v.extTrade.length < 2) errors.extTrade = "What do they do? e.g. “Electrician”.";
      else if (v.extTrade.length > REPLY_LIMITS.trade) errors.extTrade = "Keep this short.";
      else if (hasContactInfo(v.extTrade)) errors.extTrade = CONTACT;

      if (v.extArea.length > REPLY_LIMITS.area) errors.extArea = "Keep the area short, e.g. “Siddapura”.";
      else if (hasContactInfo(v.extArea)) errors.extArea = CONTACT;
    }
  }

  return errors;
}
