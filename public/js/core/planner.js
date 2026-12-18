// GearBridge's inventory logic: stock checks, hours and travel checks, and the pickup
// planner. Pure functions over the visitor's validated desk data, so the page, the
// agent tools and the tests all run the same rules.
import { formatDuration, formatTime } from "./clock.js";
import { pairKey } from "./dataset.js";
function itemName(data, itemId) {
    return data.items.find((i) => i.id === itemId)?.name ?? itemId;
}
function findStock(data, deskId, itemId) {
    return data.stock.find((s) => s.deskId === deskId && s.itemId === itemId);
}
export function deskStockView(data, desk, itemId, quantity, scenario, outages) {
    const base = { deskId: desk.id, deskName: desk.name, source: desk.stockSource };
    if (outages.stockFeedsOffline.includes(desk.id)) {
        return { ...base, count: null, status: "feed_offline", verifiedAt: null, ageMinutes: null, fresh: false, usable: false,
            note: `${desk.name} stock feed is offline, so its stock cannot be confirmed. Not planned on.` };
    }
    const rec = findStock(data, desk.id, itemId);
    if (!rec) {
        return { ...base, count: 0, status: "not_stocked", verifiedAt: null, ageMinutes: null, fresh: true, usable: false,
            note: `${desk.name} has no stock record for this item.` };
    }
    const age = scenario.now - rec.verifiedAt;
    const fresh = age >= 0 && age <= data.staleAfterMinutes;
    const verifiedAt = formatTime(rec.verifiedAt);
    const view = { ...base, count: rec.count, status: rec.status, verifiedAt, ageMinutes: age, fresh };
    if (rec.status === "out_of_service") {
        return { ...view, usable: false, note: `Out of service at ${desk.name} (${rec.count} unit(s), all out of service). Not planned on.` };
    }
    if (age < 0) {
        return { ...view, usable: false, note: `Count is stamped ${verifiedAt}, after your start time. Not planned on; check the time you entered.` };
    }
    if (!fresh) {
        return { ...view, usable: false,
            note: `Stale: ${rec.count} shown, but last verified ${verifiedAt} (${formatDuration(age)} ago; limit ${formatDuration(data.staleAfterMinutes)}). Not planned on until the desk confirms.` };
    }
    if (rec.count < quantity) {
        return { ...view, usable: false, note: `${rec.count} available, ${quantity} needed (verified ${verifiedAt}).` };
    }
    return { ...view, usable: true, note: `${rec.count} available, ${quantity} needed (verified ${verifiedAt}, ${formatDuration(age)} ago).` };
}
export function checkStock(data, request, scenario, outages) {
    const lines = request.map((line) => {
        const desks = data.desks.map((d) => deskStockView(data, d, line.itemId, line.quantity, scenario, outages));
        return {
            itemId: line.itemId,
            itemName: itemName(data, line.itemId),
            quantity: line.quantity,
            desks,
            usableDeskIds: desks.filter((d) => d.usable).map((d) => d.deskId),
        };
    });
    return {
        ok: true,
        checkedAt: formatTime(scenario.now),
        staleAfter: formatDuration(data.staleAfterMinutes),
        dataSource: data.source,
        feeds: data.desks.map((d) => ({ deskId: d.id, deskName: d.name, online: !outages.stockFeedsOffline.includes(d.id), source: d.stockSource })),
        lines,
    };
}
export function travelMinutes(data, from, to) {
    if (from === to)
        return 0;
    const m = data.travel.minutes[pairKey(from, to)];
    if (m === undefined)
        throw new Error(`No walking time from ${from} to ${to}.`);
    return m;
}
export const TRAVEL_OFFLINE_REASON = "The walking-time service is unavailable, so travel and closing times cannot be checked. GearBridge does not guess travel times, so no pickup plan is produced.";
function locationName(data, id) {
    return data.locations.find((l) => l.id === id)?.name ?? id;
}
function visit(desk, arrive) {
    const wait = Math.max(0, desk.opens - arrive);
    const start = arrive + wait;
    const done = start + desk.checkoutMinutes;
    return { arrive, wait, start, done, feasible: done <= desk.closes };
}
export function checkHoursTravel(data, scenario, outages) {
    if (outages.travelServiceOffline)
        return { ok: false, unavailable: true, reason: TRAVEL_OFFLINE_REASON };
    const startName = locationName(data, scenario.startLocationId);
    const desks = data.desks.map((d) => {
        const walk = travelMinutes(data, scenario.startLocationId, d.locationId);
        const v = visit(d, scenario.startTime + walk);
        const waitText = v.wait ? `, wait ${formatDuration(v.wait)} for opening` : "";
        return {
            deskId: d.id,
            deskName: d.name,
            where: d.where,
            opens: formatTime(d.opens),
            closes: formatTime(d.closes),
            checkoutMinutes: d.checkoutMinutes,
            lastArrival: formatTime(d.closes - d.checkoutMinutes),
            walkFromStartMinutes: walk,
            directArrival: formatTime(v.arrive),
            directDone: formatTime(v.done),
            directFeasible: v.feasible,
            calc: `${formatTime(scenario.startTime)} + ${walk} min walk = ${formatTime(v.arrive)}${waitText}; + ${d.checkoutMinutes} min checkout = ${formatTime(v.done)}; closes ${formatTime(d.closes)} → ${v.feasible ? `${formatDuration(d.closes - v.done)} to spare` : `misses closing by ${formatDuration(v.done - d.closes)}`}`,
            hoursSource: d.hoursSource,
        };
    });
    const betweenDesks = [];
    for (let i = 0; i < data.desks.length; i++) {
        for (let j = i + 1; j < data.desks.length; j++) {
            const a = data.desks[i];
            const b = data.desks[j];
            betweenDesks.push({ from: a.name, to: b.name, minutes: travelMinutes(data, a.locationId, b.locationId) });
        }
    }
    return {
        ok: true,
        day: data.dayLabel,
        start: { locationId: scenario.startLocationId, name: startName, time: formatTime(scenario.startTime) },
        desks,
        betweenDesks,
        travelSource: data.travel.source,
        dataSource: data.source,
    };
}
/** Every ordered selection of desks: [], [0], [1], [0,1], [1,0], ... */
function routes(n) {
    const out = [[]];
    const grow = (prefix) => {
        for (let i = 0; i < n; i++) {
            if (prefix.includes(i))
                continue;
            const next = [...prefix, i];
            out.push(next);
            grow(next);
        }
    };
    grow([]);
    return out;
}
function simulateRoute(data, scenario, route) {
    let at = scenario.startLocationId;
    let clock = scenario.startTime;
    const visits = [];
    for (const di of route) {
        const desk = data.desks[di];
        const v = visit(desk, clock + travelMinutes(data, at, desk.locationId));
        visits.push(v);
        if (!v.feasible)
            return { visits, feasible: false, finish: v.done };
        at = desk.locationId;
        clock = v.done;
    }
    return { visits, feasible: true, finish: clock };
}
/** Lower is better: most lines covered, then fewest stops, then earliest finish. */
function better(a, b) {
    if (a.covered !== b.covered)
        return a.covered > b.covered;
    if (a.route.length !== b.route.length)
        return a.route.length < b.route.length;
    return a.finish < b.finish;
}
/**
 * The planner. Tries every order of every subset of desks (at most 6 desks: 1,957 routes),
 * keeps routes where each stop finishes checkout before that desk closes, collects each
 * requested line at the earliest stop that has fresh, in-service stock for it, and picks
 * the route that covers the most lines with the fewest stops and the earliest finish.
 */
export function planPickup(data, request, scenario, outages) {
    if (outages.travelServiceOffline)
        return { ok: false, unavailable: true, reason: TRAVEL_OFFLINE_REASON };
    const startName = locationName(data, scenario.startLocationId);
    const common = {
        ok: true,
        day: data.dayLabel,
        start: { name: startName, time: formatTime(scenario.startTime) },
        dataSource: data.source,
    };
    if (request.length === 0) {
        return { ...common, status: "empty_request", stops: [], excluded: [], finishAt: null, splitPickup: false,
            tightest: null, startMinutes: scenario.startTime, summary: "Your request is empty. Add equipment to plan a pickup.", sources: [] };
    }
    const stock = checkStock(data, request, scenario, outages);
    const usable = stock.lines.map((line) => new Set(line.usableDeskIds.map((id) => data.desks.findIndex((d) => d.id === id))));
    let best = null;
    for (const route of routes(data.desks.length)) {
        const sim = simulateRoute(data, scenario, route);
        if (!sim.feasible)
            continue;
        const assign = usable.map((set) => route.findIndex((di) => set.has(di)));
        const covered = assign.filter((p) => p >= 0).length;
        // A stop nobody collects from is never better than the same route without it.
        if (route.some((_, pos) => !assign.includes(pos)))
            continue;
        const cand = { route, visits: sim.visits, assign, covered, finish: sim.finish };
        if (!best || better(cand, best))
            best = cand;
    }
    const chosen = best ?? { route: [], visits: [], assign: request.map(() => -1), covered: 0, finish: scenario.startTime };
    const stops = [];
    let at = scenario.startLocationId;
    let clock = scenario.startTime;
    chosen.route.forEach((di, k) => {
        const desk = data.desks[di];
        const v = chosen.visits[k];
        const walkMin = travelMinutes(data, at, desk.locationId);
        const leaveFrom = k === 0 ? startName : data.desks[chosen.route[k - 1]].name;
        const calc = [`Leave ${leaveFrom} at ${formatTime(clock)} + ${walkMin} min walk = arrive ${formatTime(v.arrive)}`];
        if (v.wait)
            calc.push(`Desk opens ${formatTime(desk.opens)}: wait ${formatDuration(v.wait)}`);
        calc.push(`Checkout ${desk.checkoutMinutes} min: ${formatTime(v.start)} → ${formatTime(v.done)}`);
        calc.push(`Desk closes ${formatTime(desk.closes)}: ${formatDuration(desk.closes - v.done)} to spare`);
        const items = request
            .filter((_, li) => chosen.assign[li] === k)
            .map((line) => ({ itemId: line.itemId, itemName: itemName(data, line.itemId), quantity: line.quantity }));
        stops.push({
            order: k + 1,
            deskId: desk.id,
            deskName: desk.name,
            where: desk.where,
            items,
            leaveFrom,
            leaveAt: formatTime(clock),
            walkMinutes: walkMin,
            arriveAt: formatTime(v.arrive),
            waitMinutes: v.wait,
            checkoutMinutes: desk.checkoutMinutes,
            doneAt: formatTime(v.done),
            closesAt: formatTime(desk.closes),
            spareMinutes: desk.closes - v.done,
            calc,
            sources: [desk.stockSource, desk.hoursSource, data.travel.source],
            minutes: { leave: clock, arrive: v.arrive, start: v.start, done: v.done, opens: desk.opens, closes: desk.closes },
        });
        at = desk.locationId;
        clock = v.done;
    });
    const excluded = [];
    stock.lines.forEach((line, li) => {
        if (chosen.assign[li] >= 0)
            return;
        const reasons = [];
        for (const view of line.desks) {
            if (!view.usable) {
                reasons.push(`${view.deskName}: ${view.note}`);
                continue;
            }
            const desk = data.desks.find((d) => d.id === view.deskId);
            const walkMin = travelMinutes(data, scenario.startLocationId, desk.locationId);
            const v = visit(desk, scenario.startTime + walkMin);
            if (!v.feasible) {
                reasons.push(`${view.deskName}: in stock, but closing time is missed. Leave ${formatTime(scenario.startTime)} + ${walkMin} min walk = arrive ${formatTime(v.arrive)}; + ${desk.checkoutMinutes} min checkout = ${formatTime(v.done)}, after closing at ${formatTime(desk.closes)}.`);
            }
            else {
                reasons.push(`${view.deskName}: in stock, but no route reaches it before closing together with the other stops.`);
            }
        }
        if (!reasons.length)
            reasons.push("No desk is entered.");
        excluded.push({ itemId: line.itemId, itemName: line.itemName, quantity: line.quantity, reasons });
    });
    const status = chosen.covered === request.length ? "complete" : chosen.covered === 0 ? "nothing_feasible" : "partial";
    const finishAt = stops.length ? formatTime(chosen.finish) : null;
    const split = stops.length > 1;
    let summary;
    if (status === "nothing_feasible")
        summary = "No requested item can be picked up before the desks close.";
    else {
        summary = `${split ? `Split pickup: ${stops.length} stops` : "One stop"} (${stops.map((s) => s.deskName).join(" → ")}), done by ${finishAt}.`;
        if (status === "partial")
            summary += ` ${excluded.length} item(s) cannot be included; see the reasons.`;
    }
    const tight = stops.reduce((m, x) => (!m || x.spareMinutes < m.spareMinutes ? x : m), null);
    const tightest = tight ? { deskName: tight.deskName, spareMinutes: tight.spareMinutes } : null;
    if (tightest)
        summary += ` Tightest margin: ${formatDuration(tightest.spareMinutes)} before ${tightest.deskName} closes.`;
    const sources = [...new Set(stops.flatMap((s) => s.sources))];
    return { ...common, status, stops, excluded, finishAt, splitPickup: split, tightest, startMinutes: scenario.startTime, summary, sources };
}
