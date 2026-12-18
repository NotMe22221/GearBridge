// Boots the agentic-web reference browser runtime (public/runtime, unchanged) in the
// page's assistant section. The runtime fetches agent-manifest.json and
// gearbridge.network.json from this folder, validates the graph and runs it in this tab.
// Before an irreversible action runs, GearBridge's own dialog shows the destination and
// exact details. The page keeps working if the assistant fails to boot.

import { HOLD_ACTION, holdReviewContent } from "./review.js";
import { openReviewDialog } from "./dialog.js";

interface ConfirmItem {
  action: string;
  description: string;
  origin: string;
  effect: string;
  arguments: Record<string, unknown>;
}

interface EngineLike {
  onActionConfirm: (items: ConfirmItem[]) => Promise<boolean>;
  mockLLM?: boolean;
  byokKey?: string;
}

export const GREETING =
  "I plan equipment pickups from the desks you loaded on this page. I ask the stock agent and the hours-and-travel agent, then build a plan with the time maths and your sources. I can also drop an item and re-plan, or record a local demo hold after you approve it.";

let defaultReview: ((items: ConfirmItem[]) => Promise<boolean>) | null = null;

/** Confirmation hook the runtime calls before any irreversible action runs. */
export async function review(items: ConfirmItem[]): Promise<boolean> {
  if (items.length === 1 && items[0]!.action === HOLD_ACTION) {
    const item = items[0]!;
    const content = holdReviewContent(item.arguments as { expectedPlanVersion: number }, item.origin, item.effect);
    if (content.refusal) {
      // No dialog: the button could not work. The runtime runs nothing and passes this
      // reason to the agent as an error from the tool.
      throw new Error(content.refusal);
    }
    return openReviewDialog(content);
  }
  if (defaultReview) return defaultReview(items);
  return false;
}

export async function startAssistant(): Promise<EngineLike | null> {
  const status = document.querySelector<HTMLElement>("#assistant-status");
  const siteBase = new URL("../../", import.meta.url).href;
  try {
    const runtimeUrl = new URL("runtime/index.js", siteBase).href;
    const { boot } = (await import(runtimeUrl)) as { boot: (sel: string, opts: Record<string, string>) => Promise<{ engine: EngineLike }> };
    const booted = await boot("#agent-app", {
      originUrl: siteBase,
      sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
    });
    defaultReview = booted.engine.onActionConfirm;
    booted.engine.onActionConfirm = review;
    const needsKey = !booted.engine.mockLLM && (!booted.engine.byokKey || booted.engine.byokKey === "demo");
    if (status) {
      status.textContent = needsKey
        ? "Agent network loaded (3 agents, 6 site tools). To chat, add your own LLM router, model and key in the settings below; the key stays in this browser. The planner above works without a key."
        : booted.engine.mockLLM
          ? "Agent network loaded with a keyless MOCK model: it walks the graph and calls each tool once, without real language understanding."
          : "Agent network loaded and connected to your model.";
    }
    if (!needsKey && !booted.engine.mockLLM) {
      const first = document.querySelector("#ns-msgs .ns-msg.bot");
      if (first) first.textContent = GREETING;
    }
    return booted.engine;
  } catch (error) {
    if (status) status.textContent = "The assistant could not load. The planner above still works.";
    console.error("Assistant startup failed", error);
    return null;
  }
}
