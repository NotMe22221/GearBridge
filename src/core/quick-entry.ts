// Quick entry: lets a visitor type their desks as short "a | b | c" lines instead of
// JSON. It only translates lines into the version-1 JSON document and then runs the
// same validator (dataset.ts), so both ways of entering data follow one set of rules.
// It contains no data of its own.

import { DATASET_VERSION, pairKey, validateDataset } from "./dataset.js";
import type { DatasetResult } from "./dataset.js";
import type { DeskData } from "./types.js";

export interface QuickEntry {
  source: string;
  dayLabel: string;
  places: string;
  desks: string;
  stock: string;
  walking: string;
}

export const QUICK_FORMATS = {
  places: "Place name",
  desks: "Desk name | Place name | opens HH:MM | closes HH:MM | checkout minutes",
  stock: "Desk name | Item name | count | verified HH:MM | out (optional: out of service)",
  walking: "Place name | Place name | walking minutes",
};

function lines(text: string): { n: number; parts: string[] }[] {
  return text
    .split(/\r?\n/)
    .map((raw, i) => ({ n: i + 1, raw: raw.trim() }))
    .filter((l) => l.raw && !l.raw.startsWith("#"))
    .map((l) => ({ n: l.n, parts: l.raw.split("|").map((p) => p.trim()) }));
}

const key = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

/** A stable id from a name: lower-case letters, digits and _ only, made unique. */
function makeId(name: string, used: Set<string>): string {
  let base = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 34) || "x";
  if (!/^[a-z0-9]/.test(base)) base = `x${base}`;
  let id = base;
  for (let i = 2; used.has(id); i++) id = `${base}_${i}`;
  used.add(id);
  return id;
}

interface Built {
  doc: Record<string, unknown> | null;
  errors: string[];
}

/** Turn the quick-entry lines into a version-1 JSON document, or line-numbered errors. */
export function quickToDocument(q: QuickEntry): Built {
  const errors: string[] = [];
  const ids = new Set<string>();
  const places = new Map<string, { id: string; name: string }>();
  const addPlace = (name: string) => {
    const k = key(name);
    if (!places.has(k)) places.set(k, { id: makeId(name, ids), name: name.trim() });
    return places.get(k)!;
  };
  for (const l of lines(q.places)) {
    if (l.parts.length !== 1 || !l.parts[0]) errors.push(`Places line ${l.n}: write one place name per line.`);
    else addPlace(l.parts[0]);
  }

  const desks = new Map<string, Record<string, unknown>>();
  for (const l of lines(q.desks)) {
    if (l.parts.length !== 5) {
      errors.push(`Desks line ${l.n}: expected 5 parts (${QUICK_FORMATS.desks}), found ${l.parts.length}.`);
      continue;
    }
    const [name, place, opens, closes, checkout] = l.parts as [string, string, string, string, string];
    if (!name || !place) {
      errors.push(`Desks line ${l.n}: the desk name and place are required.`);
      continue;
    }
    if (desks.has(key(name))) {
      errors.push(`Desks line ${l.n}: "${name}" is listed twice.`);
      continue;
    }
    const loc = addPlace(place);
    const minutes = Number(checkout);
    desks.set(key(name), { id: makeId(name, ids), name, where: loc.name, locationId: loc.id, opens, closes, checkoutMinutes: checkout === "" ? NaN : minutes });
  }

  const items = new Map<string, { id: string; name: string }>();
  const stock: Record<string, unknown>[] = [];
  for (const l of lines(q.stock)) {
    if (l.parts.length !== 4 && l.parts.length !== 5) {
      errors.push(`Stock line ${l.n}: expected 4 or 5 parts (${QUICK_FORMATS.stock}), found ${l.parts.length}.`);
      continue;
    }
    const [deskName, itemName, count, verified, flag] = l.parts as [string, string, string, string, string | undefined];
    const desk = desks.get(key(deskName));
    if (!desk) {
      errors.push(`Stock line ${l.n}: no desk called "${deskName}" in the Desks box.`);
      continue;
    }
    if (!itemName) {
      errors.push(`Stock line ${l.n}: the item name is required.`);
      continue;
    }
    if (flag !== undefined && flag.toLowerCase() !== "out") {
      errors.push(`Stock line ${l.n}: the fifth part can only be "out" (out of service).`);
      continue;
    }
    if (!items.has(key(itemName))) items.set(key(itemName), { id: makeId(itemName, ids), name: itemName });
    stock.push({
      deskId: desk["id"],
      itemId: items.get(key(itemName))!.id,
      count: count === "" ? NaN : Number(count),
      status: flag ? "out_of_service" : "in_service",
      verifiedAt: verified,
    });
  }

  const walking: Record<string, unknown>[] = [];
  for (const l of lines(q.walking)) {
    if (l.parts.length !== 3) {
      errors.push(`Walking line ${l.n}: expected 3 parts (${QUICK_FORMATS.walking}), found ${l.parts.length}.`);
      continue;
    }
    const [a, b, m] = l.parts as [string, string, string];
    const pa = places.get(key(a));
    const pb = places.get(key(b));
    if (!pa) errors.push(`Walking line ${l.n}: no place called "${a}" (add it to Places or a desk).`);
    if (!pb) errors.push(`Walking line ${l.n}: no place called "${b}" (add it to Places or a desk).`);
    if (m === "") errors.push(`Walking line ${l.n}: fill in the walking minutes.`);
    if (pa && pb && m !== "") walking.push({ from: pa.id, to: pb.id, minutes: Number(m) });
  }

  if (errors.length) return { doc: null, errors };
  const doc: Record<string, unknown> = {
    version: DATASET_VERSION,
    source: q.source,
    staleAfterMinutes: 120,
    locations: [...places.values()],
    desks: [...desks.values()],
    items: [...items.values()],
    stock,
    walkingMinutes: walking,
  };
  if (q.dayLabel.trim()) doc["dayLabel"] = q.dayLabel.trim();
  return { doc, errors: [] };
}

/** Quick entry → validated data, with friendly names in the validator's messages. */
export function parseQuickEntry(q: QuickEntry): DatasetResult & { document?: Record<string, unknown> } {
  const built = quickToDocument(q);
  if (!built.doc) return { ok: false, errors: built.errors };
  const result = validateDataset(built.doc);
  if (result.ok) return { ...result, document: built.doc };
  // Number fields arrive as NaN when text was typed; say which line in plain words.
  return { ok: false, errors: result.errors.map((e) => explainPath(e, built.doc!)) };
}

function explainPath(error: string, doc: Record<string, unknown>): string {
  const m = /^(desks|stock|walkingMinutes|locations|items)\[(\d+)\]\.?(\w*): (.*)$/.exec(error);
  if (!m) return error.replace(/^\(root\)|^source:/, (s) => (s === "source:" ? "Source:" : s));
  const [, list, idx, field, msg] = m;
  const row = (doc[list!] as Record<string, unknown>[])[Number(idx)] ?? {};
  const label = { desks: "Desk", stock: "Stock row", walkingMinutes: "Walking time", locations: "Place", items: "Item" }[list!];
  const who = String(row["name"] ?? (list === "stock" ? `${row["deskId"]} / ${row["itemId"]}` : list === "walkingMinutes" ? `${row["from"]} ↔ ${row["to"]}` : ""));
  const nice = msg!.replace("expected a whole number", "needs a whole number");
  return `${label} "${who}"${field ? ` (${field})` : ""}: ${nice}`;
}

/**
 * Lines "Place | Place | " for every walking time the planner needs and the Walking box
 * does not have yet: each place to each desk's place, and desk places to each other.
 */
export function missingWalkingLines(q: QuickEntry): string[] {
  const built = quickToDocument({ ...q, walking: "" });
  if (!built.doc) return [];
  const locs = built.doc["locations"] as { id: string; name: string }[];
  const deskLocs = [...new Set((built.doc["desks"] as { locationId: string }[]).map((d) => d.locationId))];
  const have = new Set<string>();
  const byName = new Map(locs.map((l) => [key(l.name), l.id]));
  for (const l of lines(q.walking)) {
    const a = byName.get(key(l.parts[0] ?? ""));
    const b = byName.get(key(l.parts[1] ?? ""));
    if (a && b) have.add(pairKey(a, b));
  }
  const out: string[] = [];
  const seen = new Set<string>();
  for (const loc of locs) {
    for (const dl of deskLocs) {
      if (loc.id === dl) continue;
      const k = pairKey(loc.id, dl);
      if (have.has(k) || seen.has(k)) continue;
      seen.add(k);
      out.push(`${loc.name} | ${locs.find((x) => x.id === dl)!.name} | `);
    }
  }
  return out;
}

/** The loaded data back as quick-entry text, so it can be edited. */
export function dataToQuick(data: DeskData): QuickEntry {
  const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  const placeName = (id: string) => data.locations.find((l) => l.id === id)?.name ?? id;
  const deskName = (id: string) => data.desks.find((d) => d.id === id)?.name ?? id;
  const itemName = (id: string) => data.items.find((i) => i.id === id)?.name ?? id;
  return {
    source: data.source,
    dayLabel: data.dayLabel ?? "",
    places: data.locations.map((l) => l.name).join("\n"),
    desks: data.desks.map((d) => `${d.name} | ${placeName(d.locationId)} | ${hhmm(d.opens)} | ${hhmm(d.closes)} | ${d.checkoutMinutes}`).join("\n"),
    stock: data.stock.map((s) => `${deskName(s.deskId)} | ${itemName(s.itemId)} | ${s.count} | ${hhmm(s.verifiedAt)}${s.status === "out_of_service" ? " | out" : ""}`).join("\n"),
    walking: Object.entries(data.travel.minutes).map(([k, m]) => {
      const [a, b] = k.split("|");
      return `${placeName(a!)} | ${placeName(b!)} | ${m}`;
    }).join("\n"),
  };
}
