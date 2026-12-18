// The page object. The page's own buttons and the agent's website_* tools call the same
// methods, so both follow one set of rules. Operations refuse bad input by returning
// {ok: false, reason} without changing anything; they throw only on unexpected failures.
// The store starts EMPTY: no desks until the visitor loads their own data.

import { formatTime } from "./clock.js";
import { checkHoursTravel, checkStock, planPickup } from "./planner.js";
import type { HoursTravelReport, PickupPlan, StockReport, Unavailable } from "./planner.js";
import type { DeskData, Minutes, Outages, Refusal, RequestLine, Scenario } from "./types.js";

export const MAX_QUANTITY = 5;
export const MAX_LINES = 7;

export const NO_DATA_REASON =
  "No desk data is loaded yet. The visitor must enter or import their own desks, stock, hours and walking times on the page first.";

export interface DemoHold {
  ref: string;
  planVersion: number;
  createdAt: string;
  kind: "LOCAL DEMO HOLD";
  notice: string;
  stops: { deskName: string; where: string; items: string[]; readyBy: string; holdUntil: string }[];
}

export type VersionedPlan = (PickupPlan & { version: number }) | (Unavailable & { version: number });

export interface HoldCheck {
  ok: true;
  plan: PickupPlan & { version: number };
  destination: string[];
  details: Record<string, string>;
}

export const HOLD_NOTICE =
  "Local demo hold only. It is kept in this browser tab and is lost on reload. No desk, booking system or person is contacted, and no real equipment is reserved.";

type Listener = () => void;

export class GearBridgeStore {
  private data: DeskData | null = null;
  private request: RequestLine[] = [];
  private scenario: Scenario = { startLocationId: "", startTime: 0, now: 0 };
  private outages: Outages = { stockFeedsOffline: [], travelServiceOffline: false };
  private holds: DemoHold[] = [];
  private version = 0;
  private holdSeq = 0;
  private listeners = new Set<Listener>();

  /**
   * Load validated desk data (from src/core/dataset.ts). Clears the request, outages and
   * demo holds, starts from the first location at the given time, and bumps the version.
   */
  loadData(data: DeskData, startTime: Minutes): void {
    this.data = data;
    this.request = [];
    this.outages = { stockFeedsOffline: [], travelServiceOffline: false };
    this.holds = [];
    this.holdSeq = 0;
    const t = Math.min(Math.max(0, Math.round(startTime)), 23 * 60 + 59);
    this.scenario = { startLocationId: data.locations[0]!.id, startTime: t, now: t };
    this.changed();
  }

  /** Forget all desk data: back to the empty state. */
  clearData(): void {
    this.data = null;
    this.request = [];
    this.outages = { stockFeedsOffline: [], travelServiceOffline: false };
    this.holds = [];
    this.scenario = { startLocationId: "", startTime: 0, now: 0 };
    this.changed();
  }

  hasData(): boolean {
    return this.data !== null;
  }

  getData(): DeskData | null {
    return this.data ? (JSON.parse(JSON.stringify(this.data)) as DeskData) : null;
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    for (const fn of this.listeners) fn();
  }

  private changed(): void {
    this.version += 1;
    this.emit();
  }

  itemIds(): string[] {
    return this.data?.items.map((i) => i.id) ?? [];
  }

  locationIds(): string[] {
    return this.data?.locations.map((l) => l.id) ?? [];
  }

  deskIds(): string[] {
    return this.data?.desks.map((d) => d.id) ?? [];
  }

  getVersion(): number {
    return this.version;
  }

  getRequestLines(): RequestLine[] {
    return this.request.map((l) => ({ ...l }));
  }

  getScenario(): Scenario {
    return { ...this.scenario };
  }

  getOutages(): Outages {
    return { stockFeedsOffline: [...this.outages.stockFeedsOffline], travelServiceOffline: this.outages.travelServiceOffline };
  }

  getHolds(): DemoHold[] {
    return JSON.parse(JSON.stringify(this.holds)) as DemoHold[];
  }

  private itemName(id: string): string {
    return this.data?.items.find((i) => i.id === id)?.name ?? id;
  }

  /** Plain-JSON summary of what the page shows. */
  getState() {
    const d = this.data;
    if (!d) {
      return { dataLoaded: false, reason: NO_DATA_REASON, planVersion: this.version, request: [], catalog: [], desks: [], demoHolds: [] };
    }
    return {
      dataLoaded: true,
      dataSource: d.source,
      day: d.dayLabel,
      planVersion: this.version,
      start: {
        locationId: this.scenario.startLocationId,
        name: d.locations.find((l) => l.id === this.scenario.startLocationId)?.name ?? this.scenario.startLocationId,
        time: formatTime(this.scenario.startTime),
      },
      request: this.request.map((l) => ({ itemId: l.itemId, itemName: this.itemName(l.itemId), quantity: l.quantity })),
      catalog: d.items.map((i) => ({ itemId: i.id, itemName: i.name })),
      desks: d.desks.map((x) => ({ deskId: x.id, deskName: x.name, where: x.where })),
      outages: {
        stockFeedsOffline: this.outages.stockFeedsOffline.map((id) => d.desks.find((x) => x.id === id)?.name ?? id),
        travelServiceOffline: this.outages.travelServiceOffline,
      },
      demoHolds: this.getHolds(),
    };
  }

  private noData(): Unavailable {
    return { ok: false, unavailable: true, reason: NO_DATA_REASON };
  }

  // ----- reads -----

  checkStock(itemIds?: string[]): StockReport | Refusal | Unavailable {
    if (!this.data) return this.noData();
    let lines = this.request;
    if (itemIds && itemIds.length) {
      const unknown = itemIds.find((id) => !this.itemIds().includes(id));
      if (unknown) return { ok: false, reason: `Unknown item id: ${unknown}. Use an itemId from website_get_request's catalog.`, field: "itemIds" };
      lines = itemIds.map((id) => this.request.find((l) => l.itemId === id) ?? { itemId: id, quantity: 1 });
    }
    return checkStock(this.data, lines, this.scenario, this.outages);
  }

  checkHoursTravel(): HoursTravelReport | Unavailable {
    if (!this.data) return this.noData();
    return checkHoursTravel(this.data, this.scenario, this.outages);
  }

  buildPlan(): VersionedPlan {
    if (!this.data) return { ...this.noData(), version: this.version };
    return { ...planPickup(this.data, this.request, this.scenario, this.outages), version: this.version };
  }

  // ----- writes the visitor can undo on the page -----

  addItem(itemId: string, quantity = 1): { ok: true; planVersion: number } | Refusal {
    if (!this.data) return { ok: false, reason: NO_DATA_REASON };
    if (!this.itemIds().includes(itemId)) return { ok: false, reason: `Unknown item id: ${itemId}.`, field: "itemId" };
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
      return { ok: false, reason: `Quantity must be a whole number from 1 to ${MAX_QUANTITY}.`, field: "quantity" };
    }
    const existing = this.request.find((l) => l.itemId === itemId);
    if (existing) {
      if (existing.quantity + quantity > MAX_QUANTITY) {
        return { ok: false, reason: `At most ${MAX_QUANTITY} of one item per request.`, field: "quantity" };
      }
      existing.quantity += quantity;
    } else {
      if (this.request.length >= MAX_LINES) return { ok: false, reason: `At most ${MAX_LINES} different items per request.`, field: "itemId" };
      this.request.push({ itemId, quantity });
    }
    this.changed();
    return { ok: true, planVersion: this.version };
  }

  /** Remove one line from the request. Returns the recomputed plan. */
  removeItem(itemId: string): { ok: true; removed: string; planVersion: number; plan: VersionedPlan } | Refusal {
    if (!this.data) return { ok: false, reason: NO_DATA_REASON };
    const idx = this.request.findIndex((l) => l.itemId === itemId);
    if (idx < 0) {
      return { ok: false, reason: `${this.itemName(itemId)} is not in the current request. Use an itemId from website_get_request's request list.`, field: "itemId" };
    }
    this.request.splice(idx, 1);
    this.changed();
    return { ok: true, removed: this.itemName(itemId), planVersion: this.version, plan: this.buildPlan() };
  }

  setStart(locationId: string, startTime: Minutes): { ok: true } | Refusal {
    if (!this.data) return { ok: false, reason: NO_DATA_REASON };
    if (!this.locationIds().includes(locationId)) return { ok: false, reason: `Unknown start location: ${locationId}.`, field: "startLocationId" };
    if (!Number.isInteger(startTime) || startTime < 0 || startTime > 23 * 60 + 59) {
      return { ok: false, reason: "Start time must be between 12:00 AM and 11:59 PM.", field: "startTime" };
    }
    this.scenario = { startLocationId: locationId, startTime, now: startTime };
    this.changed();
    return { ok: true };
  }

  setStockFeedOffline(deskId: string, offline: boolean): { ok: true } | Refusal {
    if (!this.deskIds().includes(deskId)) return { ok: false, reason: `Unknown desk: ${deskId}.` };
    const set = new Set(this.outages.stockFeedsOffline);
    if (offline) set.add(deskId);
    else set.delete(deskId);
    this.outages.stockFeedsOffline = this.deskIds().filter((id) => set.has(id));
    this.changed();
    return { ok: true };
  }

  setTravelServiceOffline(offline: boolean): { ok: true } | Refusal {
    if (!this.data) return { ok: false, reason: NO_DATA_REASON };
    this.outages.travelServiceOffline = offline;
    this.changed();
    return { ok: true };
  }

  // ----- the irreversible-style action: a LOCAL demo hold -----

  /**
   * Read-only check for a demo hold. The confirmation dialog calls this before it opens,
   * and requestDemoHold calls it again before it records anything.
   */
  checkHold(args: { expectedPlanVersion: number }): HoldCheck | Refusal {
    if (!this.data) return { ok: false, reason: `No hold: ${NO_DATA_REASON}` };
    if (args.expectedPlanVersion !== this.version) {
      return { ok: false, field: "expectedPlanVersion",
        reason: `The plan changed after it was reviewed (reviewed version ${args.expectedPlanVersion}, current version ${this.version}). Review the current plan, then ask again.` };
    }
    const plan = this.buildPlan();
    if (!plan.ok) return { ok: false, reason: `No hold: ${plan.reason}` };
    if (plan.stops.length === 0) {
      return { ok: false, reason: plan.status === "empty_request"
        ? "No hold: the request is empty."
        : "No hold: no requested item can be picked up before the desks close." };
    }
    if (this.holds.some((h) => h.planVersion === this.version)) {
      return { ok: false, reason: `A demo hold for plan version ${this.version} already exists.` };
    }
    const destination = plan.stops.map((s) => (s.where ? `${s.deskName}, ${s.where}` : s.deskName));
    const details: Record<string, string> = {
      "Destination": `${destination.join(" + ")}. Recorded only in this browser tab; nothing is sent to the desk.`,
    };
    for (const s of plan.stops) {
      details[`Stop ${s.order}: ${s.deskName}`] =
        `${s.items.map((i) => `${i.quantity} × ${i.itemName}`).join(", ")}. Arrive ${s.arriveAt}, ready ${s.doneAt}, desk closes ${s.closesAt}.`;
    }
    if (plan.excluded.length) {
      details["Not included"] = plan.excluded.map((e) => `${e.quantity} × ${e.itemName}`).join(", ");
    }
    details["Plan version"] = String(plan.version);
    details["Data source"] = plan.dataSource;
    details["What this is"] = HOLD_NOTICE;
    return { ok: true, plan, destination, details };
  }

  requestDemoHold(args: { expectedPlanVersion: number }): { ok: true; hold: DemoHold } | Refusal {
    const check = this.checkHold(args);
    if (!check.ok) return check;
    this.holdSeq += 1;
    const hold: DemoHold = {
      ref: `DEMO-HOLD-${String(this.holdSeq).padStart(3, "0")}`,
      planVersion: check.plan.version,
      createdAt: `${this.data!.dayLabel ? `${this.data!.dayLabel}, ` : ""}start ${formatTime(this.scenario.now)}`,
      kind: "LOCAL DEMO HOLD",
      notice: HOLD_NOTICE,
      stops: check.plan.stops.map((s) => ({
        deskName: s.deskName,
        where: s.where,
        items: s.items.map((i) => `${i.quantity} × ${i.itemName}`),
        readyBy: s.doneAt,
        holdUntil: s.closesAt,
      })),
    };
    this.holds.push(hold);
    // A hold does not change the plan, so the version stays; listeners re-render.
    this.emit();
    return { ok: true, hold: JSON.parse(JSON.stringify(hold)) as DemoHold };
  }

  cancelDemoHold(ref: string): { ok: true } | Refusal {
    const idx = this.holds.findIndex((h) => h.ref === ref);
    if (idx < 0) return { ok: false, reason: `No demo hold ${ref}.` };
    this.holds.splice(idx, 1);
    this.emit();
    return { ok: true };
  }
}
