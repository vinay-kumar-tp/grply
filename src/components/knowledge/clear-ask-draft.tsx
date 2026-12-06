"use client";

import { useEffect } from "react";
import { draftKey } from "./request-form";

/** After a request is published, forget the unfinished copy kept by the Ask form. */
export function ClearAskDraft({ communityId }: { communityId: string }) {
  useEffect(() => {
    try {
      sessionStorage.removeItem(draftKey(communityId));
    } catch {
      // Storage unavailable: nothing to clear.
    }
  }, [communityId]);
  return null;
}
