/**
 * "Why connect?": facts about what has actually happened between the viewer
 * and another member, or something they offer that fits a request the viewer
 * has open. Built only from rows the viewer was allowed to read, so nothing
 * private can appear. Never a score, never "trusted" or "verified", and never
 * anything about other people's connections.
 *
 * Shared communities and interests already appear as chips on profiles, so
 * they aren't repeated here. Dependency-free so node tests can import it.
 */
import { matchNeeds } from "../requests/matching.ts";

export type ReasonRequest = {
  id: string;
  title: string;
  body: string | null;
  status: string;
  categorySlug: string;
  solvedReplyId: string | null;
};
export type ReasonReply = {
  id: string;
  requestId: string;
  kind: "answer" | "recommend" | "offer";
  isSimulated: boolean;
};
export type ReasonOffering = { label: string; kind: string; categorySlug: string | null };

export type Reason = {
  kind: "solved" | "replied" | "recommended" | "you_replied" | "offers";
  text: string;
  requestId: string;
  simulated: boolean;
};

const quote = (title: string) => `“${title}”`;

export function whyConnect({
  personId,
  myRequests,
  theirRepliesOnMine,
  recommendedOnMine,
  theirRequests,
  myRepliesOnTheirs,
  theirOfferings,
  limit = 3,
}: {
  personId: string;
  /** Requests the viewer asked. */
  myRequests: ReasonRequest[];
  /** Replies the person wrote on those requests. */
  theirRepliesOnMine: ReasonReply[];
  /** Replies (by anyone) recommending the person on those requests. */
  recommendedOnMine: ReasonReply[];
  /** Requests the person asked that the viewer can see. */
  theirRequests: { id: string; title: string }[];
  /** Replies the viewer wrote on those requests. */
  myRepliesOnTheirs: { requestId: string }[];
  /** The person's offerings the viewer can see. */
  theirOfferings: ReasonOffering[];
  limit?: number;
}): Reason[] {
  const reasons: Reason[] = [];
  const used = new Set<string>(); // one reason per request
  const mine = new Map(myRequests.map((r) => [r.id, r]));

  const add = (reason: Reason) => {
    if (used.has(reason.requestId)) return;
    used.add(reason.requestId);
    reasons.push(reason);
  };

  // 1. Their reply solved one of your requests.
  for (const reply of theirRepliesOnMine) {
    const request = mine.get(reply.requestId);
    if (request && request.solvedReplyId === reply.id) {
      add({ kind: "solved", text: `Their reply helped with your request ${quote(request.title)}`, requestId: request.id, simulated: reply.isSimulated });
    }
  }
  // 2. They replied to one of your requests.
  for (const reply of theirRepliesOnMine) {
    const request = mine.get(reply.requestId);
    if (!request) continue;
    const verb =
      reply.kind === "offer"
        ? "offered to help with"
        : reply.kind === "recommend"
          ? "recommended someone for"
          : "answered";
    add({ kind: "replied", text: `They ${verb} your request ${quote(request.title)}`, requestId: request.id, simulated: reply.isSimulated });
  }
  // 3. A neighbour recommended them on one of your requests.
  for (const reply of recommendedOnMine) {
    const request = mine.get(reply.requestId);
    if (request) {
      add({ kind: "recommended", text: `A neighbour recommended them for your request ${quote(request.title)}`, requestId: request.id, simulated: reply.isSimulated });
    }
  }
  // 4. You replied to one of theirs.
  const theirs = new Map(theirRequests.map((r) => [r.id, r]));
  for (const reply of myRepliesOnTheirs) {
    const request = theirs.get(reply.requestId);
    if (request) add({ kind: "you_replied", text: `You replied to their request ${quote(request.title)}`, requestId: request.id, simulated: false });
  }
  // 5. Something they offer fits a request you still have open.
  const repliedOn = new Set(theirRepliesOnMine.map((r) => r.requestId));
  const fits = matchNeeds(
    personId,
    theirOfferings,
    myRequests
      .filter((r) => !used.has(r.id))
      .map((r) => ({ ...r, authorId: null, replierIds: repliedOn.has(r.id) ? [personId] : [] })),
    limit,
  );
  for (const fit of fits) {
    add({
      kind: "offers",
      text:
        fit.reason === "words"
          ? `They offer ${fit.offering}, which matches your open request ${quote(fit.request.title)}`
          : `They offer ${fit.offering}, on the same topic as your open request ${quote(fit.request.title)}`,
      requestId: fit.request.id,
      simulated: false,
    });
  }

  return reasons.slice(0, limit);
}
