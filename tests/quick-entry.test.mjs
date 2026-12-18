// Quick entry: lines become the same validated data as JSON import. Test-only names.
import assert from "node:assert/strict";
import test from "node:test";
import { missingWalkingLines, dataToQuick, parseQuickEntry } from "../public/js/core/quick-entry.js";
import { GearBridgeStore } from "../public/js/core/store.js";

const Q = {
  source: "TEST FIXTURE ONLY",
  dayLabel: "Fixture day",
  places: "Fixture Union\nFixture Dorms",
  desks: "Fixture North Desk | Fixture Library | 09:00 | 17:00 | 10\nFixture River Desk | Fixture Annex | 12:00 | 18:30 | 15",
  stock: [
    "Fixture North Desk | Camera kit | 2 | 15:40",
    "Fixture North Desk | Tripod | 3 | 15:40",
    "Fixture River Desk | Lav mic pair | 3 | 15:55",
    "Fixture River Desk | Tripod | 2 | 15:55",
    "Fixture River Desk | Soldering station | 2 | 15:55 | out",
  ].join("\n"),
  walking: [
    "Fixture Union | Fixture Library | 12",
    "Fixture Union | Fixture Annex | 18",
    "Fixture Library | Fixture Annex | 14",
    "Fixture Dorms | Fixture Library | 20",
    "Fixture Dorms | Fixture Annex | 9",
  ].join("\n"),
};

test("quick entry builds valid data and plans the same split pickup as JSON", () => {
  const r = parseQuickEntry(Q);
  assert.equal(r.ok, true, r.ok ? "" : r.errors.join("\n"));
  assert.equal(r.data.desks.length, 2);
  assert.equal(r.data.locations.length, 4, "desk places are added automatically");
  assert.equal(r.data.items.length, 4);
  assert.equal(r.data.stock.find((s) => s.itemId === "soldering_station").status, "out_of_service");
  const s = new GearBridgeStore();
  s.loadData(r.data, 16 * 60 + 10);
  s.setStart("fixture_union", 16 * 60 + 10);
  s.addItem("camera_kit", 1);
  s.addItem("lav_mic_pair", 1);
  const plan = s.buildPlan();
  assert.equal(plan.splitPickup, true);
  assert.deepEqual(plan.stops.map((x) => x.deskName), ["Fixture North Desk", "Fixture River Desk"]);
  assert.deepEqual(plan.stops[0].minutes, { leave: 970, arrive: 982, start: 982, done: 992, opens: 540, closes: 1020 });
  assert.deepEqual(plan.tightest, { deskName: "Fixture North Desk", spareMinutes: 28 });
  assert.match(plan.summary, /Tightest margin: 28 min before Fixture North Desk closes\./);
});

test("line-level mistakes are reported with the box and line number", () => {
  const r = parseQuickEntry({ ...Q, desks: "Fixture North Desk | Fixture Library | 09:00 | 17:00", stock: "Nowhere Desk | Tripod | 1 | 10:00", walking: "Fixture Union | Mars | 3" });
  assert.equal(r.ok, false);
  const text = r.errors.join("\n");
  assert.match(text, /Desks line 1: expected 5 parts/);
  assert.match(text, /Stock line 1: no desk called "Nowhere Desk"/);
  assert.match(text, /Walking line 1: no place called "Mars"/);
});

test("validator messages name the desk or row in plain words", () => {
  const r = parseQuickEntry({ ...Q, desks: Q.desks.replace("17:00 | 10", "5pm | 10") });
  assert.equal(r.ok, false);
  assert.match(r.errors.join("\n"), /Desk "Fixture North Desk" \(closes\): expected "HH:MM" \(24-hour\), got "5pm"/);
  const r2 = parseQuickEntry({ ...Q, stock: "Fixture North Desk | Tripod | lots | 15:40" });
  assert.match(r2.errors.join("\n"), /Stock row .*\(count\): needs a whole number/);
});

test("missing walking pairs are listed, ready to fill in", () => {
  const lines = missingWalkingLines({ ...Q, walking: "Fixture Union | Fixture Library | 12" });
  assert.deepEqual(lines.sort(), [
    "Fixture Dorms | Fixture Annex | ",
    "Fixture Dorms | Fixture Library | ",
    "Fixture Library | Fixture Annex | ",
    "Fixture Union | Fixture Annex | ",
  ].sort());
  assert.deepEqual(missingWalkingLines(Q), []);
});

test("loaded data converts back to quick-entry lines that rebuild the same data", () => {
  const first = parseQuickEntry(Q);
  const again = parseQuickEntry(dataToQuick(first.data));
  assert.equal(again.ok, true, again.ok ? "" : again.errors.join("\n"));
  assert.deepEqual(again.data.stock.length, first.data.stock.length);
  assert.deepEqual(again.data.travel.minutes, first.data.travel.minutes);
  assert.deepEqual(again.data.desks.map((d) => [d.name, d.opens, d.closes, d.checkoutMinutes]), first.data.desks.map((d) => [d.name, d.opens, d.closes, d.checkoutMinutes]));
});

test("blank boxes are refused, nothing loads", () => {
  const r = parseQuickEntry({ source: "", dayLabel: "", places: "", desks: "", stock: "", walking: "" });
  assert.equal(r.ok, false);
  assert.ok(r.errors.length >= 3);
});
