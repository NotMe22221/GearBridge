// GearBridge page script. Lets the visitor load their own desk data, renders the planner
// from the shared page object and wires the page's controls to the same methods the
// agents call. Then boots the agent runtime. No desk data ships with the page.

import { formatTime, parseInputTime, toInputTime } from "../core/clock.js";
import { EMPTY_TEMPLATE, LIMITS, datasetToJson, parseDatasetText } from "../core/dataset.js";
import { dataToQuick, missingWalkingLines, parseQuickEntry } from "../core/quick-entry.js";
import type { QuickEntry } from "../core/quick-entry.js";
import type { DeskData } from "../core/types.js";
import { checkHoursTravel, deskStockView } from "../core/planner.js";
import { MAX_QUANTITY } from "../core/store.js";
import { openReviewDialog } from "./dialog.js";
import { holdReviewContent } from "./review.js";
import { page } from "./state.js";
import { startAssistant } from "./assistant.js";

const STORAGE_KEY = "gearbridge.deskData.v1";

type Child = Node | string | null | undefined | false;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else node.setAttribute(k, v);
  }
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    node.append(typeof c === "string" ? document.createTextNode(c) : c);
  }
  return node;
}

function byId<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing #${id}`);
  return node as T;
}

function nowMinutes(): number {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}

let lastMessage: { text: string; kind: "info" | "ok" | "warn" } | null = null;

function say(text: string, kind: "info" | "ok" | "warn" = "info"): void {
  lastMessage = { text, kind };
  const box = byId("plan-message");
  box.textContent = text;
  box.className = `message ${kind}`;
}

// ---------- the visitor's data ----------

function showDataErrors(errors: string[]): void {
  const list = byId<HTMLUListElement>("data-errors");
  list.replaceChildren(...errors.map((e) => el("li", {}, e)));
  list.hidden = errors.length === 0;
}

function dataNote(text: string, kind: "info" | "ok" | "warn"): void {
  const box = byId("data-message");
  box.textContent = text;
  box.className = `message ${kind}`;
}

function acceptData(data: DeskData, from: string, scroll = true): void {
  showDataErrors([]);
  page.loadData(data, nowMinutes());
  try {
    localStorage.setItem(STORAGE_KEY, datasetToJson(data));
  } catch {
    // Storage can be unavailable (private mode); the data still works for this tab.
  }
  dataNote(`Loaded ${data.desks.length} desk(s), ${data.items.length} item(s), ${data.stock.length} stock row(s) from ${from}. Saved in this browser only.`, "ok");
  say("Data loaded. Now add the equipment you need.", "info");
  if (scroll) document.getElementById("request-heading")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function loadFromText(text: string, from: string, scroll = true): boolean {
  const result = parseDatasetText(text);
  if (!result.ok) {
    showDataErrors(result.errors);
    dataNote(`Not loaded: ${result.errors.length} problem(s) in ${from}. Nothing was changed.`, "warn");
    return false;
  }
  acceptData(result.data, from, scroll);
  return true;
}

function readQuick(): QuickEntry {
  const v = (id: string) => byId<HTMLInputElement | HTMLTextAreaElement>(id).value;
  return { source: v("q-source"), dayLabel: v("q-day"), places: v("q-places"), desks: v("q-desks"), stock: v("q-stock"), walking: v("q-walking") };
}

function writeQuick(q: QuickEntry): void {
  const set = (id: string, value: string) => { byId<HTMLInputElement | HTMLTextAreaElement>(id).value = value; };
  set("q-source", q.source);
  set("q-day", q.dayLabel);
  set("q-places", q.places);
  set("q-desks", q.desks);
  set("q-stock", q.stock);
  set("q-walking", q.walking);
}

function setupQuickForm(): void {
  byId<HTMLFormElement>("quick-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const result = parseQuickEntry(readQuick());
    if (!result.ok) {
      showDataErrors(result.errors);
      dataNote(`Not loaded: ${result.errors.length} problem(s) to fix. Nothing was changed.`, "warn");
      return;
    }
    acceptData(result.data, "the form");
  });
  byId("q-fill").addEventListener("click", () => {
    const q = readQuick();
    const missing = missingWalkingLines(q);
    if (!q.desks.trim()) {
      dataNote("Enter your desks first, then list the walking times they need.", "warn");
      return;
    }
    if (!missing.length) {
      dataNote("Every walking time the planner needs is already listed (or a Desks line has a problem: press Build to see it).", "info");
      return;
    }
    const box = byId<HTMLTextAreaElement>("q-walking");
    box.value = (box.value.trim() ? box.value.replace(/\s+$/, "") + "\n" : "") + missing.join("\n");
    dataNote(`Added ${missing.length} walking line(s). Type the minutes at the end of each.`, "info");
    box.focus();
  });
  byId("q-edit").addEventListener("click", () => {
    const data = page.getData();
    if (!data) {
      dataNote("No data is loaded yet.", "warn");
      return;
    }
    writeQuick(dataToQuick(data));
    dataNote("Your loaded data is in the form. Change it, then press Build plan data.", "info");
  });
}

function setupDataPanel(): void {
  const text = byId<HTMLTextAreaElement>("data-text");
  byId("data-load").addEventListener("click", () => {
    if (!text.value.trim()) {
      dataNote("Paste your desk data as JSON first, or choose a .json file.", "warn");
      return;
    }
    loadFromText(text.value, "the pasted JSON");
  });
  byId("data-template").addEventListener("click", () => {
    text.value = EMPTY_TEMPLATE;
    showDataErrors([]);
    dataNote("Empty template inserted. Fill in your own desks, items, stock and walking times, then press Load.", "info");
    text.focus();
  });
  byId("data-export").addEventListener("click", () => {
    const data = page.getData();
    if (!data) {
      dataNote("No data is loaded yet.", "warn");
      return;
    }
    text.value = datasetToJson(data);
    dataNote("Your loaded data is shown above as JSON. Copy it to keep a file.", "info");
  });
  byId("data-clear").addEventListener("click", () => {
    page.clearData();
    text.value = "";
    writeQuick({ source: "", dayLabel: "", places: "", desks: "", stock: "", walking: "" });
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    showDataErrors([]);
    dataNote("Your desk data was removed from this page and this browser.", "info");
    say("", "info");
  });
  const file = byId<HTMLInputElement>("data-file");
  file.addEventListener("change", async () => {
    const f = file.files?.[0];
    if (!f) return;
    if (f.size > LIMITS.textBytes) {
      dataNote(`That file is larger than ${LIMITS.textBytes / 1000} KB.`, "warn");
      return;
    }
    const content = await f.text();
    text.value = content;
    loadFromText(content, `"${f.name}"`);
    file.value = "";
  });
}

function restoreSavedData(): void {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(STORAGE_KEY);
  } catch {
    saved = null;
  }
  if (!saved) return;
  if (!loadFromText(saved, "data saved in this browser", false)) {
    dataNote("Data saved in this browser earlier no longer passes the checks, so it was not loaded. Fix it below or clear it.", "warn");
    byId<HTMLTextAreaElement>("data-text").value = saved;
  }
}

function renderDataStatus(): void {
  const data = page.getData();
  const status = byId("data-status");
  status.replaceChildren();
  if (!data) {
    status.append(el("span", { class: "status-chip" }, "No desk data loaded"));
    return;
  }
  status.append(
    el("span", { class: "status-chip good" }, "Your data is loaded"),
    ` ${data.desks.map((d) => d.name).join(", ")} · ${data.items.length} item(s) · source: ${data.source}${data.dayLabel ? ` · ${data.dayLabel}` : ""}`,
  );
}

// ---------- request & scenario ----------

function fillSelect(select: HTMLSelectElement, options: { value: string; label: string }[], keep: string): void {
  const signature = options.map((o) => `${o.value}=${o.label}`).join("\n");
  if (select.dataset["sig"] !== signature) {
    select.replaceChildren(...options.map((o) => el("option", { value: o.value }, o.label)));
    select.dataset["sig"] = signature;
  }
  if (keep && options.some((o) => o.value === keep)) select.value = keep;
}

function renderRequest(): void {
  const state = page.getState();
  const data = page.getData();
  const list = byId<HTMLUListElement>("request-list");
  list.replaceChildren();
  if (state.request.length === 0) list.append(el("li", { class: "empty" }, "No items yet. Add equipment below."));
  for (const line of state.request) {
    const remove = el("button", { type: "button", class: "link-button", "aria-label": `Remove ${line.itemName}` }, "Remove");
    remove.addEventListener("click", () => {
      const result = page.removeItem(line.itemId);
      say(result.ok ? `Removed ${result.removed}. Plan recomputed (version ${result.planVersion}).` : result.reason, result.ok ? "ok" : "warn");
    });
    list.append(el("li", {}, el("span", {}, `${line.quantity} × ${line.itemName}`), remove));
  }
  byId("plan-version").textContent = `Plan version ${state.planVersion}`;
  if (!data) return;
  const itemSelect = byId<HTMLSelectElement>("add-item");
  fillSelect(itemSelect, data.items.map((i) => ({ value: i.id, label: i.name })), itemSelect.value);
  const scenario = page.getScenario();
  fillSelect(byId<HTMLSelectElement>("start-location"), data.locations.map((l) => ({ value: l.id, label: l.name })), scenario.startLocationId);
  const time = byId<HTMLInputElement>("start-time");
  const inputTime = toInputTime(scenario.startTime);
  if (time.value !== inputTime && document.activeElement !== time) time.value = inputTime;
  byId("day-label").textContent = data.dayLabel ? `Hours and counts apply to: ${data.dayLabel}.` : "Hours and counts apply to the day you entered them for.";

  const outages = page.getOutages();
  const outageBox = byId("outage-toggles");
  const signature = data.desks.map((d) => `${d.id}=${d.name}`).join("\n");
  if (outageBox.dataset["sig"] !== signature) {
    outageBox.replaceChildren();
    for (const desk of data.desks) {
      const box = el("input", { type: "checkbox", id: `feed-offline-${desk.id}` });
      box.addEventListener("change", () => page.setStockFeedOffline(desk.id, box.checked));
      outageBox.append(el("label", { class: "toggle" }, box, ` ${desk.name} stock feed offline`));
    }
    const travel = el("input", { type: "checkbox", id: "travel-offline" });
    travel.addEventListener("change", () => page.setTravelServiceOffline(travel.checked));
    outageBox.append(el("label", { class: "toggle" }, travel, " Walking-time service offline"));
    outageBox.dataset["sig"] = signature;
  }
  for (const desk of data.desks) {
    const box = document.getElementById(`feed-offline-${desk.id}`) as HTMLInputElement | null;
    if (box) box.checked = outages.stockFeedsOffline.includes(desk.id);
  }
  byId<HTMLInputElement>("travel-offline").checked = outages.travelServiceOffline;
}

function setupControls(): void {
  const itemSelect = byId<HTMLSelectElement>("add-item");
  const qty = byId<HTMLInputElement>("add-qty");
  qty.max = String(MAX_QUANTITY);
  byId<HTMLFormElement>("add-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const result = page.addItem(itemSelect.value, Number(qty.value));
    say(result.ok ? `Added. Plan recomputed (version ${result.planVersion}).` : result.reason, result.ok ? "ok" : "warn");
  });
  const loc = byId<HTMLSelectElement>("start-location");
  const time = byId<HTMLInputElement>("start-time");
  const applyStart = () => {
    const minutes = parseInputTime(time.value);
    if (minutes === null) {
      say("Enter a start time as HH:MM.", "warn");
      return;
    }
    const result = page.setStart(loc.value, minutes);
    if (!result.ok) say(result.reason, "warn");
  };
  loc.addEventListener("change", applyStart);
  time.addEventListener("change", applyStart);
  byId("hold-button").addEventListener("click", () => void requestHoldFromPage());
}

// ---------- plan ----------

function renderPlan(): void {
  const plan = page.buildPlan();
  const box = byId("plan-body");
  box.replaceChildren();
  const holdButton = byId<HTMLButtonElement>("hold-button");
  if (!plan.ok) {
    box.append(el("p", { class: "status-chip bad" }, "Tool unavailable"), el("p", {}, plan.reason));
    holdButton.disabled = true;
    return;
  }
  const chip = {
    complete: ["good", "Feasible: everything fits"],
    partial: ["warn", "Partly feasible"],
    nothing_feasible: ["bad", "Nothing feasible"],
    empty_request: ["", "Empty request"],
  }[plan.status];
  box.append(
    el("p", {}, el("span", { class: `status-chip ${chip[0]}` }, chip[1]), plan.splitPickup ? el("span", { class: "status-chip split" }, "Split pickup") : null),
    el("p", { class: "summary" }, plan.summary),
    el("p", { class: "muted" }, `Start: ${plan.start.name}, ${plan.start.time}${plan.day ? ` (${plan.day})` : ""}.`),
  );
  const ol = el("ol", { class: "stops" });
  for (const stop of plan.stops) {
    ol.append(
      el(
        "li",
        { class: "stop" },
        el("h3", {}, `Stop ${stop.order}: ${stop.deskName}`),
        stop.where ? el("p", { class: "muted" }, stop.where) : null,
        el("p", {}, el("strong", {}, "Pick up: "), stop.items.map((i) => `${i.quantity} × ${i.itemName}`).join(", ")),
        el("p", { class: "calc-label" }, "Time calculation"),
        el("ul", { class: "calc" }, ...stop.calc.map((c) => el("li", {}, c))),
        el("p", { class: "sources" }, "Sources: ", stop.sources.join(" · ")),
      ),
    );
  }
  if (plan.stops.length) box.append(renderTimeline(plan), ol);
  if (plan.excluded.length) {
    const ex = el("div", { class: "excluded" }, el("h3", {}, "Not included, and why"));
    for (const line of plan.excluded) {
      ex.append(el("p", {}, el("strong", {}, `${line.quantity} × ${line.itemName}`)), el("ul", {}, ...line.reasons.map((r) => el("li", {}, r))));
    }
    box.append(ex);
  }
  holdButton.disabled = plan.stops.length === 0;
}

/**
 * A to-scale bar from the start time to the last closing time: walking, waiting and
 * checkout for each stop, and a marker where each visited desk closes. The text lines
 * under each stop carry the same facts for screen readers.
 */
function renderTimeline(plan: { startMinutes: number; stops: { order: number; deskName: string; minutes: { leave: number; arrive: number; start: number; done: number; closes: number } }[] }): HTMLElement {
  const from = plan.startMinutes;
  const last = Math.max(...plan.stops.map((s) => s.minutes.closes), ...plan.stops.map((s) => s.minutes.done));
  const to = last + Math.max(15, Math.round((last - from) * 0.08));
  const pct = (m: number) => `${(((m - from) / (to - from)) * 100).toFixed(2)}%`;
  const width = (a: number, b: number) => `${(((b - a) / (to - from)) * 100).toFixed(2)}%`;
  const bar = el("div", { class: "timeline-bar" });
  for (const s of plan.stops) {
    const m = s.minutes;
    const seg = (cls: string, a: number, b: number, title: string) => {
      if (b <= a) return;
      const d = el("div", { class: `tl-seg ${cls}`, title });
      d.style.left = pct(a);
      d.style.width = width(a, b);
      bar.append(d);
    };
    seg("tl-walk", m.leave, m.arrive, `Walk to ${s.deskName}: ${formatTime(m.leave)}–${formatTime(m.arrive)}`);
    seg("tl-wait", m.arrive, m.start, `Wait for ${s.deskName} to open`);
    seg("tl-checkout", m.start, m.done, `Checkout at ${s.deskName}: ${formatTime(m.start)}–${formatTime(m.done)}`);
    const label = el("span", { class: "tl-stop-label" }, String(s.order));
    label.style.left = pct(m.start);
    bar.append(label);
    const close = el("div", { class: "tl-close", title: `${s.deskName} closes ${formatTime(m.closes)}` }, el("span", {}, `${s.order} closes ${formatTime(m.closes)}`));
    close.style.left = pct(m.closes);
    // Keep a label near either edge inside the bar.
    const at = (m.closes - from) / (to - from);
    if (at > 0.8) close.classList.add("tl-close-right");
    else if (at < 0.15) close.classList.add("tl-close-left");
    bar.append(close);
  }
  return el(
    "figure",
    { class: "timeline", "aria-hidden": "true" },
    bar,
    el("div", { class: "tl-scale" }, el("span", {}, formatTime(from)), el("span", {}, formatTime(to))),
    el("figcaption", {}, el("span", { class: "key tl-walk" }), " walk ", el("span", { class: "key tl-wait" }), " wait ", el("span", { class: "key tl-checkout" }), " checkout ", el("span", { class: "key tl-close-key" }), " desk closes"),
  );
}

async function requestHoldFromPage(): Promise<void> {
  const args = { expectedPlanVersion: page.getVersion() };
  const content = holdReviewContent(args, location.origin);
  if (content.refusal) {
    say(`Not held: ${content.refusal}`, "warn");
    return;
  }
  const approved = await openReviewDialog(content);
  if (!approved) {
    say("Hold rejected. Nothing was recorded.", "info");
    return;
  }
  const result = page.requestDemoHold(args);
  say(result.ok ? `Recorded ${result.hold.ref} (local demo only, nothing was sent).` : `Not held: ${result.reason}`, result.ok ? "ok" : "warn");
}

function renderHolds(): void {
  const holds = page.getHolds();
  const box = byId("holds");
  box.replaceChildren();
  if (!holds.length) {
    box.append(el("p", { class: "muted" }, "No demo holds yet."));
    return;
  }
  for (const h of holds) {
    const cancel = el("button", { type: "button", class: "link-button" }, "Discard");
    cancel.addEventListener("click", () => {
      page.cancelDemoHold(h.ref);
      say(`Discarded ${h.ref}.`, "info");
    });
    box.append(
      el(
        "div",
        { class: "hold" },
        el("p", {}, el("strong", {}, h.ref), ` · ${h.kind} · plan version ${h.planVersion} · ${h.createdAt} `, cancel),
        el("ul", {}, ...h.stops.map((s) => el("li", {}, `${s.deskName}: ${s.items.join(", ")}. Ready ${s.readyBy}; held until ${s.holdUntil}.`))),
        el("p", { class: "muted" }, h.notice),
      ),
    );
  }
}

// ---------- the visitor's inventory and hours ----------

function renderInventory(): void {
  const data = page.getData();
  const table = byId<HTMLTableElement>("inventory");
  if (!data) {
    table.replaceChildren();
    return;
  }
  const scenario = page.getScenario();
  const outages = page.getOutages();
  const head = el("tr", {}, el("th", { scope: "col" }, "Item"), ...data.desks.map((d) => el("th", { scope: "col" }, d.name)));
  const rows = data.items.map((item) =>
    el(
      "tr",
      {},
      el("th", { scope: "row" }, item.name),
      ...data.desks.map((desk) => {
        const v = deskStockView(data, desk, item.id, 1, scenario, outages);
        const label =
          v.status === "feed_offline" ? "Feed offline"
          : v.status === "not_stocked" ? "No record"
          : v.status === "out_of_service" ? `${v.count} · out of service`
          : !v.fresh ? `${v.count} · not fresh (verified ${v.verifiedAt})`
          : `${v.count} · verified ${v.verifiedAt}`;
        const cls = v.status === "feed_offline" || v.status === "out_of_service" || !v.fresh ? "cell-warn" : v.count ? "" : "cell-zero";
        return el("td", { class: cls }, label);
      }),
    ),
  );
  table.replaceChildren(
    el("caption", {}, `Your data · source: ${data.source} · freshness judged at your start time ${formatTime(scenario.now)} (limit ${data.staleAfterMinutes} min)`),
    el("thead", {}, head),
    el("tbody", {}, ...rows),
  );
}

function renderHours(): void {
  const box = byId("hours");
  box.replaceChildren();
  const data = page.getData();
  if (!data) return;
  const report = checkHoursTravel(data, page.getScenario(), page.getOutages());
  if (!report.ok) {
    box.append(el("p", { class: "status-chip bad" }, "Walking-time service offline"), el("p", {}, report.reason));
    return;
  }
  box.append(
    el("ul", {}, ...report.desks.map((d) => el("li", {}, el("strong", {}, d.deskName), ` · open ${d.opens}–${d.closes} · checkout ${d.checkoutMinutes} min · last workable arrival ${d.lastArrival}`, el("br"), el("span", { class: "muted" }, `Direct from start: ${d.calc}`)))),
    el("p", { class: "muted" }, report.betweenDesks.length ? `Between desks: ${report.betweenDesks.map((b) => `${b.from} ↔ ${b.to} ${b.minutes} min`).join("; ")}. ` : "", `Walking times source: ${report.travelSource}.`),
  );
}

function renderAll(): void {
  const has = page.hasData();
  byId("empty-state").hidden = has;
  byId("planner").hidden = !has;
  byId("inventory-section").hidden = !has;
  renderDataStatus();
  renderRequest();
  renderPlan();
  renderHolds();
  renderInventory();
  renderHours();
  if (lastMessage) {
    const box = byId("plan-message");
    box.textContent = lastMessage.text;
    box.className = `message ${lastMessage.kind}`;
  }
}

setupDataPanel();
setupQuickForm();
setupControls();
page.subscribe(renderAll);
renderAll();
restoreSavedData();

// Boot the agent network last; the planner above works without it.
void startAssistant();
