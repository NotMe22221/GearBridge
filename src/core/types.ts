// Shared data shapes for GearBridge. Everything here is plain JSON so it can cross
// the browser runtime's action boundary (which deep-copies results through JSON).
// GearBridge ships with NO desk data: the visitor enters or imports their own, and
// src/core/dataset.ts validates it into a DeskData.

/** Minutes since local midnight on the pickup day, e.g. 16 * 60 + 10 for 4:10 PM. */
export type Minutes = number;

export interface Location {
  id: string;
  name: string;
}

export interface Desk {
  id: string;
  name: string;
  /** Where the desk is, as a visitor would read it. */
  where: string;
  locationId: string;
  opens: Minutes;
  closes: Minutes;
  /** Minutes the desk needs to check out one visit's items. */
  checkoutMinutes: number;
  /** Where the stock counts came from, as the visitor described it. */
  stockSource: string;
  /** Where the opening hours came from, as the visitor described it. */
  hoursSource: string;
}

export interface Item {
  id: string;
  name: string;
}

export type StockStatus = "in_service" | "out_of_service";

export interface StockRecord {
  deskId: string;
  itemId: string;
  count: number;
  status: StockStatus;
  /** When the count was last confirmed, on the pickup day. */
  verifiedAt: Minutes;
}

export interface TravelTable {
  source: string;
  /** Walking minutes, keyed "a|b" with ids sorted. */
  minutes: Record<string, number>;
}

/** Validated desk data, as entered or imported by the visitor. */
export interface DeskData {
  /** The visitor's description of where the data came from. Cited in every plan. */
  source: string;
  /** Which day the hours and counts apply to, as the visitor wrote it, or null. */
  dayLabel: string | null;
  staleAfterMinutes: number;
  locations: Location[];
  desks: Desk[];
  items: Item[];
  stock: StockRecord[];
  travel: TravelTable;
}

export interface RequestLine {
  itemId: string;
  quantity: number;
}

/** Simulated outages, so the visitor can see how unavailable tools are handled. */
export interface Outages {
  /** Desk ids whose stock feed is treated as offline. */
  stockFeedsOffline: string[];
  travelServiceOffline: boolean;
}

export interface Scenario {
  startLocationId: string;
  startTime: Minutes;
  /** The time stock freshness is judged at. Equal to startTime. */
  now: Minutes;
}

export type Refusal = { ok: false; reason: string; field?: string };
