// Registers GearBridge's site actions with the browser runtime. agent-manifest.json loads
// this module through "actions.module"; the names in "actions.agentTools" become model
// tools called website_<name>. Every action wraps a method of the page object, so the
// agents and the page's own buttons share one set of rules. The runtime validates
// arguments against inputSchema before execute runs, and asks the visitor to confirm
// "irreversible" actions first.
import { page } from "./state.js";
const noArgs = { type: "object", properties: {}, additionalProperties: false };
export function actionDefinitions() {
    return [
        {
            name: "get_request",
            description: "Read whether desk data is loaded, its source, the visitor's equipment request (items and quantities), start place and time, the item catalog with itemIds, simulated outages, demo holds and planVersion. Changes nothing.",
            effect: "read",
            inputSchema: noArgs,
            execute: () => page.getState(),
        },
        {
            name: "check_stock",
            description: "Stock agent's tool. For each requested item, report every desk's count, freshness (verified time and age), service status and stock-feed status, and whether the desk can be planned on. Stale counts, out-of-service units and offline feeds are never usable. Changes nothing.",
            effect: "read",
            inputSchema: {
                type: "object",
                additionalProperties: false,
                properties: {
                    itemIds: {
                        type: "array",
                        minItems: 1,
                        maxItems: 7,
                        items: { type: "string", minLength: 1, maxLength: 40 },
                        description: "Optional. Item ids to check instead of the current request, from website_get_request's catalog.",
                    },
                },
            },
            execute: (args) => page.checkStock(args["itemIds"]),
        },
        {
            name: "check_hours_travel",
            description: "Hours-and-travel agent's tool. Report each desk's hours, checkout minutes, latest workable arrival, walking minutes from the visitor's start and between desks, and the direct-trip time calculation. Returns ok false with unavailable true when the walking-time service is down. Changes nothing.",
            effect: "read",
            inputSchema: noArgs,
            execute: () => page.checkHoursTravel(),
        },
        {
            name: "build_pickup_plan",
            description: "Coordinator's tool. Compute the feasible pickup plan for the current request: ordered stops, items per stop, the time calculation and sources for each stop, items left out with reasons, and planVersion. Returns ok false when travel times are unavailable. Changes nothing.",
            effect: "read",
            inputSchema: noArgs,
            execute: () => page.buildPlan(),
        },
        {
            name: "remove_item",
            description: "Remove one item from the visitor's request on the page and return the recomputed plan. Only when the visitor asks. The visitor can add it back on the page. Returns ok false if the item is not in the request.",
            effect: "write",
            inputSchema: {
                type: "object",
                additionalProperties: false,
                required: ["itemId"],
                properties: {
                    itemId: {
                        type: "string",
                        minLength: 1,
                        maxLength: 40,
                        description: "Item id from website_get_request's request list.",
                    },
                },
            },
            execute: (args) => page.removeItem(String(args["itemId"])),
        },
        {
            name: "request_demo_hold",
            description: "Record a LOCAL DEMO hold for the current plan in this browser tab only. It never contacts a desk or reserves real equipment. The browser shows the visitor the destination and exact details and asks them to approve first. The site refuses a stale expectedPlanVersion or a plan with no feasible stop.",
            effect: "irreversible",
            inputSchema: {
                type: "object",
                additionalProperties: false,
                required: ["expectedPlanVersion"],
                properties: {
                    expectedPlanVersion: {
                        type: "integer",
                        minimum: 0,
                        description: "planVersion from website_build_pickup_plan, read in this same turn.",
                    },
                },
            },
            execute: (args) => page.requestDemoHold({ expectedPlanVersion: Number(args["expectedPlanVersion"]) }),
        },
    ];
}
/** The runtime calls the module's registerActions export. */
export function registerActions(actions) {
    for (const definition of actionDefinitions())
        actions.register(definition);
}
