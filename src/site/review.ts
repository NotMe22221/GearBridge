// What the demo-hold approval dialog says. Plain data, so tests can check it without a
// DOM. Both the page's own "Request demo hold" button and the agent's
// website_request_demo_hold call use this, so the visitor sees the same destination and
// exact details either way.

import { page } from "./state.js";

export const HOLD_ACTION = "request_demo_hold";

export interface ReviewContent {
  title: string;
  sentence: string;
  confirm: string;
  decline: string;
  details: Record<string, string>;
  exact: string;
  refusal?: string;
}

export const HOLD_DIALOG = {
  title: "Record this local demo hold?",
  sentence:
    "GearBridge will record a demo hold in this browser tab for the stops below. Nothing is sent to any desk and no real equipment is reserved.",
  confirm: "Record demo hold",
  decline: "Don't hold",
};

export function holdReviewContent(args: { expectedPlanVersion: number }, origin: string, effect = "irreversible"): ReviewContent {
  const exact = `${HOLD_ACTION} on ${origin} (${effect})\n${JSON.stringify(args, null, 2)}`;
  const check = page.checkHold(args);
  if (!check.ok) {
    return { ...HOLD_DIALOG, details: {}, exact, refusal: check.reason };
  }
  return { ...HOLD_DIALOG, details: { ...check.details, "Handled by": `${origin} (this page's own code)` }, exact };
}
