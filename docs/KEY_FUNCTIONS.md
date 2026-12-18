# The three most important functions in GearBridge

## 1. `validateDataset(raw)`, in `src/core/dataset.ts`

**What it does:** it is the gatekeeper for your desk data. GearBridge ships with no data, so everything it knows comes
through this function.

**How it works, in plain English:** it reads the JSON you pasted or imported and checks it field by field. Times must
look like `17:00`. Every desk must point at a place that exists, and every stock row at a desk and an item that
exist. Counts must be whole numbers. No id can appear twice, and misspelt fields are rejected. Finally it checks that
there is a walking time from every place to every desk and between desks. Any problem goes on a list with its exact
location, such as `desks[0].closes`. If the list is not empty, nothing is loaded at all. If it is empty, the function
turns the text into the numbers the planner uses: times become minutes after midnight, and walking times go into a
lookup table.

**Why it matters:** the planner can trust its input, so it never has to guess, and a typo can never quietly produce a
wrong plan.

## 2. `planPickup(data, request, scenario, outages)`, in `src/core/planner.ts`

**What it does:** it decides which desks to visit, in what order, and what to collect at each, so that you get as
much of your list as possible before the desks close.

**How it works, in plain English:**

1. For each item you asked for, it works out which desks can really supply it: the stock record exists, it is in
   service, there are enough units, the count was checked recently enough before your start time, and that desk's
   stock feed is not marked offline.
2. It tries every order of every group of desks. With at most 6 desks that is under 2,000 routes, which is quick.
3. For each route it walks the clock forward from your start: walk to the desk, wait if it isn't open yet, add the
   checkout time, and check that you finish before closing. A route that misses any closing time is thrown away.
4. On each surviving route, each item is collected at the first stop that can supply it.
5. It keeps the best route: the most items covered, then the fewest stops, then the earliest finish.
6. It writes down the maths for each stop (for example "leave 4:10 PM + 12 min walk = arrive 4:22 PM") with the
   sources, and for every item left out it explains why, desk by desk.

If the walking-time service is marked offline, it refuses to plan at all rather than guess travel times.

## 3. `checkHold(args)` with `requestDemoHold(args)`, in `src/core/store.ts`

**What it does:** this pair guards the only "irreversible" action, recording a local demo hold. It works the same
whether the request comes from the page's button or from an agent.

**How it works, in plain English:** `checkHold` changes nothing. It answers "would this hold be allowed, and what
exactly would it cover?" It refuses if no data is loaded, if the plan changed since it was reviewed (the plan version
in the request no longer matches), if no stop is reachable, if a tool is offline, or if this version is already held.
Otherwise it returns the details the approval dialog shows: destination desks, items, arrival and ready times,
closing times, the plan version and the data source. The dialog opens only after this check passes. If you approve,
`requestDemoHold` runs the same check again, in case something changed while the dialog was open. Only then does it
record a hold with a `DEMO-HOLD-…` reference in this browser tab. Nothing is ever sent to a desk.

**Why it matters:** the model can only ask; the page decides, and you approve. The hold always matches exactly what
you saw.

---

## Quiz

1. You paste data where one desk's `closes` is `"5pm"`. What happens to the data that was loaded before?
2. A desk shows 4 LED panels, last verified 7 hours before your start time, and your limit is 120 minutes. Will the
   planner send you there for an LED panel?
3. You review a hold for plan version 6, then remove an item before pressing approve. What happens?

### Answers

1. Nothing changes. `validateDataset` reports `desks[n].closes: expected "HH:MM" (24-hour), got "5pm"`, and the
   whole document is refused, so the previously loaded data stays as it was.
2. No. The count is older than the freshness limit at your start time, so that desk is not usable for that item. The
   plan lists the item as not included and gives the reason ("Stale: 4 shown, but last verified …").
3. Removing the item bumps the plan to version 7, so `checkHold` (run again by `requestDemoHold`) refuses with "The
   plan changed after it was reviewed …" and no hold is recorded.
