# GearBridge

**An open agentic website that plans one walk to collect borrowed equipment from several desks before they close.**
Built for the Open Agentic Web Challenge, against the agentic-web spec at tag `0.1.0` (MVP Profile 0.2).

**Live site:** https://notme22221.github.io/GearBridge/ (GitHub Pages, deployed by `.github/workflows/pages.yml` after
every check passes). Network URL (spec §3.2): `https://notme22221.github.io/GearBridge/gearbridge`.

GearBridge **ships with no desk data**. You load your own desks, stock, opening hours and walking times as JSON
(paste, import a file, or start from an empty template). Every field is validated before use; see
[`public/DATA_FORMAT.md`](public/DATA_FORMAT.md). Until you load data, the page shows an empty state. Demo holds live
only in the browser tab: GearBridge never books real equipment or contacts anyone.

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

The flow works locally and `npm test` passes: TypeScript build, reference network check, 36 public-file checks,
41 tests. The pre-submission checklist is `docs/SUBMISSION_CHECKLIST.md`; what is verified and what is not is in
`docs/SPEC_CONFORMANCE.md`.

## AI use

See `AI_USE_LOG.md`.

## License

Apache License 2.0: see `LICENSE` and `NOTICE`. The bundled runtime, build script and test helper come from the
agentic-web project, also under Apache-2.0; see `vendor/agentify-website/PROVENANCE.md`.
