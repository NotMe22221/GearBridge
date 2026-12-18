# Pre-submission checklist (reviewed 2026-12-17)

Status key: **Done** = verified here · **You** = only you can do it · **Gap** = not met or not verifiable now.
Sources: Devpost official rules (sections 1, 3, 4, 6) and the Overview page, read 2026-12-17; agentic-web spec at tag
`0.1.0` (MVP Profile 0.2). Deadline: **Mon Jan 11, 2027, 8:00 am Pacific** (10:00 am Central, 16:00 UTC).

## A. Eligibility and entry (rules §3, §4)

| Requirement | Proof | Status |
| --- | --- | --- |
| Age of majority where you live; not in an excluded country or region; not a sponsor, partner or judge employee or family | your own situation | **You**: confirm |
| Registered on Devpost ("Join hackathon") | your Devpost account | **You** |
| Project is new, or significantly updated after Nov 11, 2026 8 pm PT | built Dec 17, 2026 (`AI_USE_LOG.md`) | Done; say "built during the Submission Period" in the description |
| No financial or preferential support from the sponsor | your situation | **You**: confirm |
| Original work you own; open-source parts used under their licenses and built upon | `vendor/agentify-website/PROVENANCE.md`; runtime `LICENSE.txt` kept; GearBridge code is new | Done; GearBridge is licensed Apache-2.0 (`LICENSE`, `NOTICE`) |
| Third-party APIs used under their terms | only the visitor's own LLM provider, via BYOK; the runtime is Apache-2.0 | Done |

## B. What to create (rules §4 "Project Requirements")

| Requirement | Proof | Status |
| --- | --- | --- |
| Working open agentic website built with standard open web technologies | static HTML/CSS/ES modules, compiled TypeScript, no framework | Done |
| Conforms to the spec as of the period start | `docs/SPEC_CONFORMANCE.md`; reference validator passes; runtime unchanged by hash | Done (gaps listed there) |
| Publicly accessible | https://notme22221.github.io/GearBridge/ (GitHub Pages; checked 2026-12-17) | Done |
| Runs consistently in a current browser | clean-session run in a Chromium-based browser, locally and on the live site; mobile layout checked | Done in Chromium; **You**: check Firefox or Safari (not tested) |
| Functions as depicted in the video and description | the video must use the hosted or local build of this code | **You** |

## C. Submission requirements (rules §4)

| Requirement | GearBridge file / proof | Status |
| --- | --- | --- |
| URL of the public site | https://notme22221.github.io/GearBridge/ | Done |
| Public conforming `.json` describing the agent network | `gearbridge.network.json` (Neuro SAN data model, built and validated by the reference script) | Done |
| A `runtime` file that runs the network in the browser | `runtime/index.js` (agentic-web 0.1.0 reference runtime) | Done |
| An interface for users or agents to interact with the network | `index.html`: planner + chat + agents panel | Done |
| Optional interface to configure LLMs and keys | runtime's **BYOK / router settings** panel | Done (not exercised with a real key: **Gap**) |
| Network interacts with the website | 6 registered site actions (`website_*` tools), tested | Done |
| Optionally interacts with or is called by other agentic sites | `peer_policy: closed` | **Gap** (optional) |
| Text description of features and functionality | use `README.md` "What it does" as a base; say that data must be loaded and how | **You** |
| Demo video under 2 minutes, browser footage, **you** explaining (not AI-generated), public on YouTube | cue sheet `docs/WALKTHROUGH_90S.md` | **You** |
| Video has no third-party trademarks or copyrighted music without permission | keep the BYOK settings collapsed (provider URL and name); no music unless you own it; **your real data may contain your school's name or logo, which is a trademark: check with the school or use plain desk names** | **You** |
| One or more screenshots | `docs/SCREENSHOTS.md` (11 shots) | **You** |
| If you used Otari: account email and one problem plus improvement | Otari not used | n/a |
| English materials | all English | Done |
| Free, unrestricted access for testing until the judging period ends (Jan 18, 2027, 5 pm PT) | keep the repo public and Pages on; every push to `main` redeploys, so avoid risky pushes during judging | **You** |

## D0. Official Stage 1 script

| Requirement | Proof | Status |
| --- | --- | --- |
| `node conformance/check_site.mjs <URL>` from the agentic-web repo returns PASS on the exact submitted URL (announced in Devpost Updates, Dec 17) | run 2026-12-17 on https://notme22221.github.io/GearBridge/: **PASS** (details in `JUDGING_REVIEW.md`) | Done; re-run after every deploy and just before submitting |
| P2: a real model accepts the page's request | needs `CONFORMANCE_OPENAI_API_KEY` set (one short request) | **You**: optional, with a low-limit key |

## D. Spec 0.1.0 checks (§3.3 files, §3.1 runtime, §4 inference, §5 security, §6 interop)

| Requirement | Proof | Status |
| --- | --- | --- |
| `agent-manifest.json` with `name`, `front_man`, `hocon`, router metadata, peer policy | file; `check:public` | Done |
| Network definition resolved, data-only, Neuro SAN data model | built by the reference script; only reference fields used | Done |
| `links.json` | file (no peers) | Done |
| CORS on public artifacts | GitHub Pages sends `Access-Control-Allow-Origin: *` on every public file (curl, 2026-12-17) | Done |
| HTTPS in production | GitHub Pages, HTTPS enforced | Done |
| Parse and validate before any model call | runtime; test "published network passes the runtime's validator" | Done |
| Local site actions with validated arguments; destination and arguments shown before an irreversible action | `request_demo_hold` dialog; tests | Done |
| Writes reviewed before they run | runtime 0.1.0 confirms only `irreversible`; `remove_item` runs at once (undoable on the page) | **Gap** (runtime limit) |
| Fail closed; report unavailable capabilities | outage and no-data tests | Done |
| Credential handling: key only to the chosen router, never in files or URLs | runtime behaviour; secret scan of public files; no key used | Done (runtime path not exercised with a key) |
| §6: two-agent network + manifest from an HTTPS host | 3-agent network on GitHub Pages | Done |
| §6: run with the published default router | needs a key (default is the real BYOK router) | **Gap** until you test with your key |
| §6: call an internal agent and a grounded capability | scripted and mock runs: coordinator → stock/hours agents → `website_*` tools | Done |
| §6: load a named network from a second origin; key isolation; private-context filtering | not built (no peers, no `sly_data`) | **Gap** |
| §6: stop an invalid network, cycle, over-budget request, denied origin with visible errors | runtime features; not demonstrated with GearBridge | **Gap** (not demonstrated) |

## E. Review results

| Check | Result |
| --- | --- |
| Build and all checks (`npm test`) | pass: TypeScript, reference network check (1 deliberate warning: no CRUSE), 36 public checks, 47 tests |
| Clean browser session | pass (details in `SPEC_CONFORMANCE.md`) |
| Exposed secrets | none in any project file or `public/`; the scanner was shown to flag a planted fake key |
| Copied assets | runtime, build script and test helper copied unchanged under Apache-2.0 and credited; CSS variables and mount markup adapted from the same skill (credited); favicon drawn for this project; no images, fonts or music |
| Misleading data | none ships: fictional data only in `tests/fixtures/`, labelled "TEST FIXTURE ONLY", and `check:public` fails if any of it reaches `public/` |
| Unsupported claims | README, page and docs say only what was verified; demo holds are labelled local and non-binding everywhere; the default router is real, and keyless chat says it needs a key |
| Biggest issue found and fixed | the agent runtime sometimes failed to load because Python's dev server reset connections on Windows; replaced with `scripts/serve.mjs` |
| Live-site issue found and fixed | right after the first deploy, one module returned a transient 503 and the page silently had dead buttons; the page now says it did not load and asks for a reload |
| Hosting limit | GitHub Pages shares one origin across all your Pages sites, and their `localStorage` (saved desk data and any saved BYOK key) is shared too; see `HOSTING.md` |
| Smaller fixes | **Clear my data** now also empties the text box; outage checkboxes no longer lose keyboard focus on every change |
