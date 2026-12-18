// Validates desk data the visitor enters or imports (JSON, format version 1) and turns
// it into the DeskData the planner uses. Every problem is reported with its path, and
// nothing is loaded unless the whole document is valid. The format is documented in
// docs/DATA_FORMAT.md.
import { parseInputTime } from "./clock.js";
export const DATASET_VERSION = 1;
export const LIMITS = { locations: 20, desks: 6, items: 50, stock: 300, walking: 400, textBytes: 200_000 };
const ID = /^[a-z0-9][a-z0-9_-]{0,39}$/;
class Checker {
    errors = [];
    err(path, msg) {
        if (this.errors.length < 50)
            this.errors.push(`${path}: ${msg}`);
    }
    obj(v, path, allowed) {
        if (!v || typeof v !== "object" || Array.isArray(v)) {
            this.err(path, "expected an object");
            return null;
        }
        for (const k of Object.keys(v))
            if (!allowed.includes(k))
                this.err(`${path}.${k}`, `unknown field (allowed: ${allowed.join(", ")})`);
        return v;
    }
    arr(v, path, min, max) {
        if (!Array.isArray(v)) {
            this.err(path, "expected a list");
            return [];
        }
        if (v.length < min)
            this.err(path, `needs at least ${min} entr${min === 1 ? "y" : "ies"}`);
        if (v.length > max)
            this.err(path, `at most ${max} entries`);
        return v.slice(0, max);
    }
    str(v, path, min, max) {
        if (typeof v !== "string") {
            this.err(path, "expected text");
            return "";
        }
        const s = v.trim();
        if (s.length < min)
            this.err(path, min === 1 ? "must not be empty" : `at least ${min} characters`);
        if (s.length > max)
            this.err(path, `at most ${max} characters`);
        return s;
    }
    optStr(v, path, max) {
        if (v === undefined || v === null || v === "")
            return null;
        return this.str(v, path, 0, max);
    }
    id(v, path) {
        const s = this.str(v, path, 1, 40);
        if (s && !ID.test(s))
            this.err(path, `"${s}" is not a valid id (lower-case letters, digits, _ or -; up to 40)`);
        return s;
    }
    int(v, path, min, max) {
        if (typeof v !== "number" || !Number.isInteger(v)) {
            this.err(path, "expected a whole number");
            return min;
        }
        if (v < min || v > max)
            this.err(path, `must be from ${min} to ${max}`);
        return v;
    }
    time(v, path) {
        if (typeof v !== "string") {
            this.err(path, 'expected a time as "HH:MM" (24-hour)');
            return 0;
        }
        const m = parseInputTime(v);
        if (m === null) {
            this.err(path, `expected "HH:MM" (24-hour), got "${v.slice(0, 20)}"`);
            return 0;
        }
        return m;
    }
}
export function pairKey(a, b) {
    return [a, b].sort().join("|");
}
/** Parse JSON text, then validate it. */
export function parseDatasetText(text) {
    if (text.length > LIMITS.textBytes)
        return { ok: false, errors: [`(file): larger than ${LIMITS.textBytes / 1000} KB`] };
    let raw;
    try {
        raw = JSON.parse(text);
    }
    catch (e) {
        return { ok: false, errors: [`(file): not valid JSON: ${e.message}`] };
    }
    return validateDataset(raw);
}
export function validateDataset(raw) {
    const c = new Checker();
    const root = c.obj(raw, "(root)", ["version", "source", "dayLabel", "staleAfterMinutes", "locations", "desks", "items", "stock", "walkingMinutes", "travelSource"]);
    if (!root)
        return { ok: false, errors: c.errors };
    if (root["version"] !== DATASET_VERSION)
        c.err("version", `must be ${DATASET_VERSION}`);
    const source = c.str(root["source"], "source", 1, 200);
    const dayLabel = c.optStr(root["dayLabel"], "dayLabel", 60);
    const stale = root["staleAfterMinutes"] === undefined ? 120 : c.int(root["staleAfterMinutes"], "staleAfterMinutes", 1, 1440);
    const travelSource = c.optStr(root["travelSource"], "travelSource", 200) ?? source;
    const unique = (path, ids) => {
        const seen = new Set();
        ids.forEach((id, i) => {
            if (!id)
                return;
            if (seen.has(id))
                c.err(`${path}[${i}].id`, `duplicate id "${id}"`);
            seen.add(id);
        });
    };
    const locations = c.arr(root["locations"], "locations", 1, LIMITS.locations).map((v, i) => {
        const p = `locations[${i}]`;
        const o = c.obj(v, p, ["id", "name"]) ?? {};
        return { id: c.id(o["id"], `${p}.id`), name: c.str(o["name"], `${p}.name`, 1, 80) };
    });
    unique("locations", locations.map((l) => l.id));
    const locIds = new Set(locations.map((l) => l.id));
    const desks = c.arr(root["desks"], "desks", 1, LIMITS.desks).map((v, i) => {
        const p = `desks[${i}]`;
        const o = c.obj(v, p, ["id", "name", "where", "locationId", "opens", "closes", "checkoutMinutes", "stockSource", "hoursSource"]) ?? {};
        const name = c.str(o["name"], `${p}.name`, 1, 80);
        const locationId = c.id(o["locationId"], `${p}.locationId`);
        if (locationId && !locIds.has(locationId))
            c.err(`${p}.locationId`, `no location with id "${locationId}"`);
        const opens = c.time(o["opens"], `${p}.opens`);
        const closes = c.time(o["closes"], `${p}.closes`);
        if (typeof o["opens"] === "string" && typeof o["closes"] === "string" && opens >= closes)
            c.err(`${p}.closes`, "must be later than opens (same day)");
        return {
            id: c.id(o["id"], `${p}.id`),
            name,
            where: c.optStr(o["where"], `${p}.where`, 120) ?? "",
            locationId,
            opens,
            closes,
            checkoutMinutes: c.int(o["checkoutMinutes"], `${p}.checkoutMinutes`, 0, 240),
            stockSource: c.optStr(o["stockSource"], `${p}.stockSource`, 160) ?? `${name || "desk"} stock: ${source}`,
            hoursSource: c.optStr(o["hoursSource"], `${p}.hoursSource`, 160) ?? `${name || "desk"} hours: ${source}`,
        };
    });
    unique("desks", desks.map((d) => d.id));
    const deskIds = new Set(desks.map((d) => d.id));
    const items = c.arr(root["items"], "items", 1, LIMITS.items).map((v, i) => {
        const p = `items[${i}]`;
        const o = c.obj(v, p, ["id", "name"]) ?? {};
        return { id: c.id(o["id"], `${p}.id`), name: c.str(o["name"], `${p}.name`, 1, 80) };
    });
    unique("items", items.map((x) => x.id));
    const itemIds = new Set(items.map((x) => x.id));
    const seenStock = new Set();
    const stock = c.arr(root["stock"], "stock", 0, LIMITS.stock).map((v, i) => {
        const p = `stock[${i}]`;
        const o = c.obj(v, p, ["deskId", "itemId", "count", "status", "verifiedAt"]) ?? {};
        const deskId = c.id(o["deskId"], `${p}.deskId`);
        const itemId = c.id(o["itemId"], `${p}.itemId`);
        if (deskId && !deskIds.has(deskId))
            c.err(`${p}.deskId`, `no desk with id "${deskId}"`);
        if (itemId && !itemIds.has(itemId))
            c.err(`${p}.itemId`, `no item with id "${itemId}"`);
        const key = `${deskId}|${itemId}`;
        if (seenStock.has(key))
            c.err(p, `a second row for desk "${deskId}" and item "${itemId}"`);
        seenStock.add(key);
        const status = o["status"] === undefined ? "in_service" : o["status"];
        if (status !== "in_service" && status !== "out_of_service")
            c.err(`${p}.status`, 'must be "in_service" or "out_of_service"');
        return { deskId, itemId, count: c.int(o["count"], `${p}.count`, 0, 999), status: status, verifiedAt: c.time(o["verifiedAt"], `${p}.verifiedAt`) };
    });
    const minutes = {};
    c.arr(root["walkingMinutes"], "walkingMinutes", 0, LIMITS.walking).forEach((v, i) => {
        const p = `walkingMinutes[${i}]`;
        const o = c.obj(v, p, ["from", "to", "minutes"]) ?? {};
        const from = c.id(o["from"], `${p}.from`);
        const to = c.id(o["to"], `${p}.to`);
        if (from && !locIds.has(from))
            c.err(`${p}.from`, `no location with id "${from}"`);
        if (to && !locIds.has(to))
            c.err(`${p}.to`, `no location with id "${to}"`);
        if (from && from === to)
            c.err(p, "from and to must differ");
        const m = c.int(o["minutes"], `${p}.minutes`, 0, 600);
        const key = pairKey(from, to);
        if (from && to && from !== to) {
            if (key in minutes && minutes[key] !== m)
                c.err(p, `conflicts with an earlier walking time for ${from} ↔ ${to}`);
            minutes[key] = m;
        }
    });
    // Every place you can start from must reach every desk, and desks must reach each other.
    if (c.errors.length === 0) {
        const missing = [];
        const deskLocs = [...new Set(desks.map((d) => d.locationId))];
        for (const loc of locations) {
            for (const dl of deskLocs) {
                if (loc.id === dl)
                    continue;
                if (!(pairKey(loc.id, dl) in minutes))
                    missing.push(`${loc.id} ↔ ${dl}`);
            }
        }
        for (const m of [...new Set(missing.map((x) => x.split(" ↔ ").sort().join(" ↔ ")))])
            c.err("walkingMinutes", `missing a walking time for ${m}`);
    }
    if (c.errors.length)
        return { ok: false, errors: c.errors };
    return {
        ok: true,
        data: { source, dayLabel, staleAfterMinutes: stale, locations, desks, items, stock, travel: { source: travelSource, minutes } },
    };
}
/** The same document back, for "show my data as JSON". */
export function datasetToJson(data) {
    const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
    const doc = {
        version: DATASET_VERSION,
        source: data.source,
        ...(data.dayLabel ? { dayLabel: data.dayLabel } : {}),
        staleAfterMinutes: data.staleAfterMinutes,
        locations: data.locations,
        desks: data.desks.map((d) => ({ id: d.id, name: d.name, where: d.where, locationId: d.locationId, opens: hhmm(d.opens), closes: hhmm(d.closes), checkoutMinutes: d.checkoutMinutes, stockSource: d.stockSource, hoursSource: d.hoursSource })),
        items: data.items,
        stock: data.stock.map((s) => ({ deskId: s.deskId, itemId: s.itemId, count: s.count, status: s.status, verifiedAt: hhmm(s.verifiedAt) })),
        walkingMinutes: Object.entries(data.travel.minutes).map(([k, minutes]) => {
            const [from, to] = k.split("|");
            return { from, to, minutes };
        }),
        travelSource: data.travel.source,
    };
    return JSON.stringify(doc, null, 2);
}
/** An empty starting document: field names only, no data. */
export const EMPTY_TEMPLATE = JSON.stringify({ version: 1, source: "", dayLabel: "", staleAfterMinutes: 120, locations: [], desks: [], items: [], stock: [], walkingMinutes: [] }, null, 2);
