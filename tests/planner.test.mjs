// Inventory logic: split pickups, missed closing times, stale stock, unavailable tools,
// removing an item and recomputing, and the empty state. Runs the compiled TypeScript in
// public/js against the test-only fixture in tests/fixtures/.
import assert from "node:assert/strict";
import test from "node:test";
import { GearBridgeStore } from "../public/js/core/store.js";
import { DEFAULT_REQUEST, fixtureData, fixtureStore, t } from "./fixture.mjs";

const store = (request, startLocationId = "union", startTime = t(16, 10)) => fixtureStore(request, startLocationId, startTime);

test("split pickup: camera kit only at North, lav mic only at River", () => {
  const plan = store(DEFAULT_REQUEST).buildPlan();
  assert.equal(plan.ok, true);
  assert.equal(plan.status, "complete");
  assert.equal(plan.splitPickup, true);
  assert.deepEqual(plan.stops.map((s) => s.deskId), ["north", "river"]);
  const [n, r] = plan.stops;
  // Hand-checked: 4:10 + 12 = 4:22; +10 checkout = 4:32; closes 5:00 -> 28 min spare.
  assert.equal(n.arriveAt, "4:22 PM");
  assert.equal(n.doneAt, "4:32 PM");
  assert.equal(n.spareMinutes, 28);
  // 4:32 + 14 = 4:46; +15 = 5:01; closes 6:30 -> 89 min spare.
  assert.equal(r.leaveAt, "4:32 PM");
  assert.equal(r.arriveAt, "4:46 PM");
  assert.equal(r.doneAt, "5:01 PM");
  assert.equal(r.spareMinutes, 89);
  assert.deepEqual(n.items.map((i) => i.itemId).sort(), ["camera_kit", "led_panel", "tripod"]);
  assert.deepEqual(r.items.map((i) => i.itemId), ["lav_mic"]);
  assert.equal(n.calc[0], "Leave Fixture Union at 4:10 PM + 12 min walk = arrive 4:22 PM");
  assert.ok(n.calc.some((c) => c === "Desk closes 5:00 PM: 28 min to spare"));
  assert.ok(n.sources.includes("Fixture North Desk stock: TEST FIXTURE ONLY - fictional desks for automated tests; never shipped"));
  assert.ok(n.sources.includes("Fixture walking table"));
  assert.equal(plan.finishAt, "5:01 PM");
  assert.match(plan.dataSource, /TEST FIXTURE/);
});

test("the earlier-closing desk is visited first; the reverse order would miss it", () => {
  // Riverside first: 4:10+18=4:28, +15=4:43, +14=4:57 at Northgate, +10=5:07 > 5:00.
  const plan = store(DEFAULT_REQUEST).buildPlan();
  assert.equal(plan.stops[0].deskId, "north");
});

test("missed closing time: camera kit is left out with the time calculation", () => {
  const plan = store(DEFAULT_REQUEST, "union", t(16, 45)).buildPlan();
  assert.equal(plan.status, "partial");
  assert.deepEqual(plan.stops.map((s) => s.deskId), ["river"]);
  assert.deepEqual(plan.stops[0].items.map((i) => i.itemId).sort(), ["lav_mic", "tripod"]);
  const camera = plan.excluded.find((e) => e.itemId === "camera_kit");
  assert.ok(camera, "camera kit must be excluded");
  const reason = camera.reasons.find((r) => r.startsWith("Fixture North Desk"));
  // 4:45 + 12 = 4:57; +10 = 5:07, after 5:00.
  assert.match(reason, /closing time is missed/);
  assert.match(reason, /arrive 4:57 PM/);
  assert.match(reason, /= 5:07 PM, after closing at 5:00 PM/);
  // The LED panel: Northgate misses closing, Riverside's count is stale.
  const led = plan.excluded.find((e) => e.itemId === "led_panel");
  assert.ok(led.reasons.some((r) => /Stale: 4 shown, but last verified 9:05 AM/.test(r)));
});

test("nothing feasible after both desks close", () => {
  const plan = store(DEFAULT_REQUEST, "union", t(18, 30)).buildPlan();
  assert.equal(plan.status, "nothing_feasible");
  assert.equal(plan.stops.length, 0);
  assert.equal(plan.excluded.length, 4);
});

test("arriving before opening waits and shows the wait in the calculation", () => {
  // Counts confirmed at 10:30 AM, trip starts at 11:00 AM from the dorms.
  const data = fixtureData();
  for (const row of data.stock) row.verifiedAt = t(10, 30);
  const s = new GearBridgeStore();
  s.loadData(data, t(11, 0));
  s.setStart("west_dorms", t(11, 0));
  s.addItem("lav_mic", 1);
  const stop = s.buildPlan().stops[0];
  assert.equal(stop.deskId, "river");
  assert.equal(stop.arriveAt, "11:09 AM");
  assert.equal(stop.waitMinutes, 51);
  assert.ok(stop.calc.includes("Desk opens 12:00 PM: wait 51 min"));
  assert.equal(stop.doneAt, "12:15 PM");
});

test("stale stock is never planned on", () => {
  const s = store([{ itemId: "led_panel", quantity: 2 }]);
  // Northgate has 1 (fresh), Riverside shows 4 but was verified at 9:05 AM.
  const plan = s.buildPlan();
  assert.equal(plan.status, "nothing_feasible");
  const reasons = plan.excluded[0].reasons.join(" | ");
  assert.match(reasons, /Fixture North Desk: 1 available, 2 needed/);
  assert.match(reasons, /Fixture River Desk: Stale: 4 shown, but last verified 9:05 AM \(7 h 5 min ago; limit 2 h\)/);
  const stock = s.checkStock();
  assert.equal(stock.lines[0].desks.find((d) => d.deskId === "river").fresh, false);
});

test("stock becomes stale as the start time moves later", () => {
  // Northgate verified 3:40 PM. At 5:41 PM that is 2 h 1 min old.
  const s = store([{ itemId: "projector", quantity: 1 }], "union", t(17, 41));
  const line = s.checkStock().lines[0];
  assert.equal(line.desks.find((d) => d.deskId === "north").fresh, false);
  assert.deepEqual(line.usableDeskIds, ["river"]);
});

test("out-of-service equipment is unavailable", () => {
  const plan = store([{ itemId: "soldering_station", quantity: 1 }]).buildPlan();
  assert.equal(plan.status, "nothing_feasible");
  const reasons = plan.excluded[0].reasons.join(" | ");
  assert.match(reasons, /Out of service at Fixture River Desk/);
  assert.match(reasons, /Fixture North Desk has no stock record for this item/);
});

test("an offline stock feed fails closed for that desk only", () => {
  const s = store(DEFAULT_REQUEST);
  s.setStockFeedOffline("river", true);
  const plan = s.buildPlan();
  assert.equal(plan.status, "partial");
  assert.deepEqual(plan.stops.map((x) => x.deskId), ["north"]);
  const lav = plan.excluded.find((e) => e.itemId === "lav_mic");
  assert.ok(lav.reasons.some((r) => /stock feed is offline/.test(r)));
  const feeds = s.checkStock().feeds;
  assert.deepEqual(feeds.map((f) => f.online), [true, false]);
});

test("walking-time service offline: no plan, no guessed times", () => {
  const s = store(DEFAULT_REQUEST);
  s.setTravelServiceOffline(true);
  const plan = s.buildPlan();
  assert.equal(plan.ok, false);
  assert.equal(plan.unavailable, true);
  assert.match(plan.reason, /walking-time service is unavailable/);
  const hours = s.checkHoursTravel();
  assert.equal(hours.ok, false);
  assert.equal(hours.unavailable, true);
  // Stock still works on its own.
  assert.equal(s.checkStock().ok, true);
});

test("insufficient quantity at every desk", () => {
  const plan = store([{ itemId: "tripod", quantity: 4 }]).buildPlan();
  assert.equal(plan.status, "nothing_feasible");
  assert.match(plan.excluded[0].reasons.join(" "), /3 available, 4 needed/);
});

test("removing an item recomputes the plan and bumps the version", () => {
  const s = store(DEFAULT_REQUEST);
  const before = s.getVersion();
  const result = s.removeItem("lav_mic");
  assert.equal(result.ok, true);
  assert.equal(result.removed, "Lav mic pair");
  assert.equal(result.planVersion, before + 1);
  assert.equal(result.plan.version, before + 1);
  // Without the lav mic, everything comes from Northgate: one stop.
  assert.equal(result.plan.splitPickup, false);
  assert.deepEqual(result.plan.stops.map((x) => x.deskId), ["north"]);
  assert.equal(s.getRequestLines().length, 3);
});

test("removing an item that is not in the request is refused and changes nothing", () => {
  const s = store(DEFAULT_REQUEST);
  const before = s.getVersion();
  const result = s.removeItem("cordless_drill");
  assert.equal(result.ok, false);
  assert.match(result.reason, /not in the current request/);
  assert.equal(s.getVersion(), before);
  assert.equal(s.getRequestLines().length, 4);
});

test("removing the late item turns a partial plan into a complete one", () => {
  const s = store(DEFAULT_REQUEST, "union", t(16, 45));
  assert.equal(s.buildPlan().status, "partial");
  s.removeItem("camera_kit");
  s.removeItem("led_panel");
  const plan = s.buildPlan();
  assert.equal(plan.status, "complete");
  assert.deepEqual(plan.stops.map((x) => x.deskId), ["river"]);
});

test("empty request", () => {
  const plan = store([]).buildPlan();
  assert.equal(plan.status, "empty_request");
});

test("add item validates id, quantity and limits", () => {
  const s = store([]);
  assert.equal(s.addItem("nope", 1).ok, false);
  assert.equal(s.addItem("tripod", 0).ok, false);
  assert.equal(s.addItem("tripod", 6).ok, false);
  assert.equal(s.addItem("tripod", 5).ok, true);
  assert.equal(s.addItem("tripod", 1).ok, false);
  assert.deepEqual(s.getRequestLines(), [{ itemId: "tripod", quantity: 5 }]);
});

test("empty state: no data, nothing to plan, everything refuses clearly", () => {
  const s = new GearBridgeStore();
  assert.equal(s.hasData(), false);
  assert.equal(s.getState().dataLoaded, false);
  const plan = s.buildPlan();
  assert.equal(plan.ok, false);
  assert.match(plan.reason, /No desk data is loaded/);
  assert.equal(s.checkStock().ok, false);
  assert.equal(s.checkHoursTravel().ok, false);
  assert.equal(s.addItem("tripod", 1).ok, false);
  assert.equal(s.removeItem("tripod").ok, false);
  assert.equal(s.requestDemoHold({ expectedPlanVersion: s.getVersion() }).ok, false);
});

test("clearing data returns to the empty state", () => {
  const s = store(DEFAULT_REQUEST);
  assert.equal(s.buildPlan().ok, true);
  s.clearData();
  assert.equal(s.hasData(), false);
  assert.equal(s.getRequestLines().length, 0);
  assert.equal(s.buildPlan().ok, false);
});

test("a count stamped after the start time is not planned on", () => {
  const s = store([{ itemId: "tripod", quantity: 1 }], "union", t(15, 0));
  const line = s.checkStock().lines[0];
  assert.deepEqual(line.usableDeskIds, []);
  assert.match(line.desks[0].note, /after your start time/);
});
