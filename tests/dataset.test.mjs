// The desk-data validator: valid data loads; every kind of mistake is reported with its
// path and nothing loads. Uses the test-only fixture.
import assert from "node:assert/strict";
import test from "node:test";
import { EMPTY_TEMPLATE, datasetToJson, parseDatasetText, validateDataset } from "../public/js/core/dataset.js";
import { FIXTURE_TEXT } from "./fixture.mjs";

const base = () => JSON.parse(FIXTURE_TEXT);

function errorsFor(mutate) {
  const doc = base();
  mutate(doc);
  const r = validateDataset(doc);
  assert.equal(r.ok, false, "expected the document to be refused");
  return r.errors.join("\n");
}

test("the fixture is valid and converts times to minutes", () => {
  const r = parseDatasetText(FIXTURE_TEXT);
  assert.equal(r.ok, true, r.ok ? "" : r.errors.join("\n"));
  assert.equal(r.data.desks[0].opens, 9 * 60);
  assert.equal(r.data.desks[1].closes, 18 * 60 + 30);
  assert.equal(r.data.stock[0].status, "in_service");
  assert.equal(r.data.travel.minutes["lib|union"], 12);
  assert.equal(r.data.desks[0].stockSource, "Fixture North Desk stock: TEST FIXTURE ONLY - fictional desks for automated tests; never shipped");
});

test("export round-trips to the same data", () => {
  const first = parseDatasetText(FIXTURE_TEXT);
  const again = parseDatasetText(datasetToJson(first.data));
  assert.equal(again.ok, true);
  assert.deepEqual(again.data, first.data);
});

test("the empty template contains no data and is refused until filled in", () => {
  const doc = JSON.parse(EMPTY_TEMPLATE);
  assert.deepEqual([doc.locations, doc.desks, doc.items, doc.stock, doc.walkingMinutes], [[], [], [], [], []]);
  const r = parseDatasetText(EMPTY_TEMPLATE);
  assert.equal(r.ok, false);
  assert.match(r.errors.join("\n"), /source: must not be empty/);
  assert.match(r.errors.join("\n"), /desks: needs at least 1 entry/);
});

test("not JSON, wrong version, too large", () => {
  assert.match(parseDatasetText("{nope").errors[0], /not valid JSON/);
  assert.match(errorsFor((d) => { d.version = 2; }), /version: must be 1/);
  assert.match(parseDatasetText(" ".repeat(200_001)).errors[0], /larger than 200 KB/);
});

test("bad times and same-day hours", () => {
  assert.match(errorsFor((d) => { d.desks[0].closes = "5pm"; }), /desks\[0\]\.closes: expected "HH:MM" \(24-hour\), got "5pm"/);
  assert.match(errorsFor((d) => { d.desks[0].opens = "25:00"; }), /desks\[0\]\.opens/);
  assert.match(errorsFor((d) => { d.desks[0].opens = "18:00"; }), /desks\[0\]\.closes: must be later than opens/);
  assert.match(errorsFor((d) => { d.stock[0].verifiedAt = 1540; }), /stock\[0\]\.verifiedAt: expected a time/);
});

test("unknown references, duplicates and unknown fields", () => {
  assert.match(errorsFor((d) => { d.desks[0].locationId = "nowhere"; }), /desks\[0\]\.locationId: no location with id "nowhere"/);
  assert.match(errorsFor((d) => { d.stock[0].itemId = "ghost"; }), /stock\[0\]\.itemId: no item with id "ghost"/);
  assert.match(errorsFor((d) => { d.items.push({ id: "tripod", name: "Again" }); }), /duplicate id "tripod"/);
  assert.match(errorsFor((d) => { d.stock.push({ ...d.stock[0] }); }), /a second row for desk "north" and item "camera_kit"/);
  assert.match(errorsFor((d) => { d.desks[0].closingTime = "17:00"; }), /desks\[0\]\.closingTime: unknown field/);
  assert.match(errorsFor((d) => { d.desks[0].id = "North Desk"; }), /not a valid id/);
});

test("numbers out of range and bad status", () => {
  assert.match(errorsFor((d) => { d.stock[0].count = -1; }), /stock\[0\]\.count: must be from 0 to 999/);
  assert.match(errorsFor((d) => { d.stock[0].count = 1.5; }), /stock\[0\]\.count: expected a whole number/);
  assert.match(errorsFor((d) => { d.desks[0].checkoutMinutes = 999; }), /checkoutMinutes: must be from 0 to 240/);
  assert.match(errorsFor((d) => { d.stock[0].status = "broken"; }), /stock\[0\]\.status/);
  assert.match(errorsFor((d) => { d.desks = d.desks.concat(Array.from({ length: 6 }, (_, i) => ({ ...d.desks[0], id: `x${i}` }))); }), /desks: at most 6 entries/);
});

test("missing or conflicting walking times are listed", () => {
  assert.match(errorsFor((d) => { d.walkingMinutes = d.walkingMinutes.filter((w) => !(w.from === "lib" && w.to === "annex")); }), /missing a walking time for annex ↔ lib/);
  assert.match(errorsFor((d) => { d.walkingMinutes.push({ from: "lib", to: "union", minutes: 99 }); }), /conflicts with an earlier walking time/);
  assert.match(errorsFor((d) => { d.walkingMinutes.push({ from: "lib", to: "lib", minutes: 1 }); }), /from and to must differ/);
});
