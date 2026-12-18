// Test-only helpers. The fixture under tests/fixtures/ is fictional and never shipped:
// scripts/check-public.mjs fails if any of its names appear in public/.
import { readFileSync } from "node:fs";
import { parseDatasetText } from "../public/js/core/dataset.js";
import { GearBridgeStore } from "../public/js/core/store.js";

export const FIXTURE_TEXT = readFileSync(new URL("./fixtures/campus.fixture.json", import.meta.url), "utf8");

export function fixtureData() {
  const r = parseDatasetText(FIXTURE_TEXT);
  if (!r.ok) throw new Error(`fixture invalid: ${r.errors.join("; ")}`);
  return r.data;
}

export const t = (h, m) => h * 60 + m;

export const DEFAULT_REQUEST = [
  { itemId: "camera_kit", quantity: 1 },
  { itemId: "lav_mic", quantity: 1 },
  { itemId: "tripod", quantity: 1 },
  { itemId: "led_panel", quantity: 1 },
];

/** Load the fixture into a store, set the start, and add the request lines. */
export function loadFixture(store, request = DEFAULT_REQUEST, startLocationId = "union", startTime = t(16, 10)) {
  store.loadData(fixtureData(), startTime);
  const s = store.setStart(startLocationId, startTime);
  if (!s.ok) throw new Error(s.reason);
  for (const line of request) {
    const r = store.addItem(line.itemId, line.quantity);
    if (!r.ok) throw new Error(r.reason);
  }
  return store;
}

export function fixtureStore(request, startLocationId, startTime) {
  return loadFixture(new GearBridgeStore(), request, startLocationId, startTime);
}
