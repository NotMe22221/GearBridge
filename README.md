# GearBridge

**Three browser-run agents plan one walk that collects borrowed equipment from several campus desks before they
close, and show the maths for every stop.**

**Live:** https://notme22221.github.io/GearBridge/ · **Network URL:** `https://notme22221.github.io/GearBridge/gearbridge`
· **Official Stage 1 check** (`conformance/check_site.mjs`, run 2026-12-17 on the live URL): **PASS**

## The problem

Student filmmakers, makers and club organisers borrow gear from more than one campus desk: a media desk has the
camera, the makerspace has the microphones. Each desk has its own hours and checkout time, and stock lists go stale.
People find out at the counter that the item is gone, or arrive five minutes after closing. GearBridge answers one
question: *can I get everything on my list today, and in what order?*

## Try it in about a minute

1. Open the live site. Under **0 · Your desks**, type one line per desk (`Desk | Place | 09:00 | 17:00 | 10`), one
   line per stock count, and press **List missing walking times** to get the walks to fill in. Then press
   **Build plan data**. Nothing ships pre-filled: GearBridge plans only with the desks you enter.
2. Add the equipment you need. When no single desk has everything, you get a **split pickup**: the order that beats
   each closing time, a to-scale timeline, the time calculation for every stop, and your sources.
3. Ask the agents (bring your own OpenAI-compatible key): "Why is one of my items not in the plan?", "Drop the first
   item and re-plan", "Hold the current plan for me". A hold always opens a page-owned approval dialog first, and is
   only a local demo: nothing is booked.

## How it uses the open agentic web spec

- A public Neuro SAN network (`gearbridge.network.json`) and `agent-manifest.json`: a **coordinator** that delegates
  to a **stock agent** and an **hours-and-travel agent**, run in the visitor's browser by the agentic-web 0.1.0
  reference runtime (unmodified, verified by hash).
- Six **registered site actions** with validated arguments are the agents' only way to touch the page. Effects are
  declared; the one irreversible action asks the visitor first.
- BYOK: the visitor's key goes only to their chosen router (Stage 1 check P6). Static hosting, CORS on every public
  file, `.well-known` discovery files.

## Security approach

- **The model proposes; the page decides.** Every action argument is validated by the runtime's schema check and then
  by the site's own rules. Unknown ids are refused and nothing changes. The only irreversible action, a local demo
  hold, opens a dialog owned by the page, not the model. It shows the destination desks, items, times, data source and
  the exact call. Focus starts on the heading, so a stray Enter cannot approve. The hold is refused if the plan
  changed after review.
- **Prompt injection.** All agents are told to treat tool results as data, not instructions. Text the visitor typed
  (desk and item names) is length-limited, never executed, and rendered only with `textContent`: GearBridge's own
  code has no `innerHTML`, `eval` or network calls. Even a manipulated model cannot book anything: there is nothing
  real to book, and the hold still needs the visitor's click.
- **Fail closed.** Stale counts, out-of-service units, an offline stock feed or an offline walking-time service are
  never planned around. The plan says what is missing instead of guessing.
- **Keys and data.** No keys anywhere in the repo or site (checked on every build). The visitor's desk data and key
  stay in their browser. `peer_policy` is closed: no third-party origin is contacted.
- **Releases.** GitHub Pages deploys only after the TypeScript build, the reference network check, 36 public-file
  checks (runtime hashes, secrets, no demo data) and 47 tests pass.

## What it does

- A **coordinator** agent asks a **stock agent** and an **hours-and-travel agent**, then calls the site's planner.
  The agents are defined in a public JSON network and run in the visitor's browser on the agentic-web reference runtime.
- The plan shows, for every stop, the items, a **time calculation** (leave + walk = arrive; wait for opening;
  checkout; minutes to spare before closing) and the **sources** you gave for the data.
- **Split pickups**: items only one desk has are routed across desks, in the order that beats each closing time.
- **Missed closing times**: an item that cannot be reached in time is left out, with the calculation that shows why.
- **Stale stock** (older than your limit at your start time), **out-of-service tools**, an **offline stock feed** and
  an **offline walking-time service** all fail closed with a visible reason. No guessed numbers.
- **Remove an item and recompute**, from the page or by asking the agent.
- **Local demo hold**: a registered `irreversible` site action. Before it runs, a dialog shows the destination desks,
  items, times, plan version, data source, origin and the exact call. It is refused if the plan changed after review.

## Layout

```text
src/core/          TypeScript: data validator (dataset.ts), time maths, planner, store (page object)
src/site/          TypeScript: page UI and data panel, site actions, approval dialog, runtime mount
public/            the hostable site (compiled JS in public/js/); contains no desk data
  index.html, styles.css, DATA_FORMAT.md
  gearbridge.hocon            network source (Neuro SAN HOCON)
  gearbridge.network.json     published network (generated; do not edit)
  agent-manifest.json         discovery manifest
  links.json, agent-mcp.json, .well-known/   link map and optional discovery files
  runtime/                    agentic-web 0.1.0 reference runtime, unmodified
  _headers, .htaccess         CORS and worker CSP for static hosts
tests/             Node tests; tests/fixtures/ holds the ONLY fictional data, used by tests, never shipped
scripts/           check-public.mjs (public-file, secret and no-demo-data checks); serve.mjs (local server)
vendor/            reference build/validator script, provenance, runtime hashes
docs/              SUBMISSION_CHECKLIST.md, SPEC_CONFORMANCE.md, KEY_FUNCTIONS.md, HOSTING.md,
                   SCREENSHOTS.md, WALKTHROUGH_90S.md
```

## Run it

```powershell
npm install
npm test
npm run serve
```

Then open http://127.0.0.1:8090/ and load your desk data. The planner works without any LLM key. To chat with the
agents, open **BYOK / router settings** under the chat and enter your own OpenAI-compatible router, model and key
(see `docs/HOSTING.md` first). Without a key the chat says it needs one and sends nothing anywhere.

## Status

The flow works locally and on the live site, and `npm test` passes: TypeScript build, reference network check,
36 public-file checks, 47 tests. The pre-submission checklist is `docs/SUBMISSION_CHECKLIST.md`; what is verified and what is not is in
`docs/SPEC_CONFORMANCE.md`.

## AI use

See `AI_USE_LOG.md`.

## License

Apache License 2.0: see `LICENSE` and `NOTICE`. The bundled runtime, build script and test helper come from the
agentic-web project, also under Apache-2.0; see `vendor/agentify-website/PROVENANCE.md`.
