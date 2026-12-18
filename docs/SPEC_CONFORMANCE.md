# Spec version, reference runtime and conformance status

## Which version applies

The official rules (section 4, "What to Create") require conformance to "the open agentic web specification
published at https://github.com/cognizant-ai-labs/agentic-web as of the start of the Submission Period". The
Submission Period starts **Wednesday, November 11, 2026, 8:00 pm Pacific** (= 2026-11-12T04:00:00Z).

| Item | Pinned value | How it was verified |
| --- | --- | --- |
| Repository state at period start | commit `e4a8727d5c6807233b8976f28494bbdac7bc1c6e` (2026-11-11 19:57:53 PT) | GitHub API: last commit on `main` before 2026-11-12T04:00:00Z |
| Release tag | `0.1.0` (points at exactly `e4a8727`) | `git/refs/tags/0.1.0` |
| Spec document | `docs/worldwide_agentic_web_mvp_spec.md` at `0.1.0`: "MVP Profile 0.2, 6 November 2026" | read in full |
| Network schema (normative per spec §2, §8) | Neuro SAN `docs/agent_hocon_reference.md` at `ebcf0ed` (2026-11-04, last change before period start) | fetched; the fields used were checked against it |
| Reference runtime | `skills/agentify-website/runtime/` at `0.1.0`: nsdeploy browser runtime at nsdeploy `23df164` (2026-11-10) plus the agentic-web edits for `website_*` site tools | `runtime/README.md`; 32 files copied byte-for-byte, SHA-256 list in `vendor/agentify-website/runtime.sha256`, re-checked by `npm run check:public` |
| Reference validator | `skills/agentify-website/scripts/build_network.mjs` at `0.1.0` | copied unchanged to `vendor/agentify-website/` |

Later tags exist (`0.2.0` to `0.2.3`; `0.2.3` was published on Dec 18, 2026 UTC). The spec text from `0.1.0` to
`0.2.3` changes only editorially: it is relabelled "MVP Profile 0.3, 18 November 2026", private SharePoint links are
replaced with GitHub links, and two typos are fixed. The runtime and tooling changed a lot. GearBridge stays on `0.1.0`
because the rules name that point in time.

## Network fields used, all present in the pinned Neuro SAN reference

Top level: `metadata` (`description`, `tags`, `sample_queries`), `llm_config.model_name`, `max_steps`,
`commondefs.replacement_strings`, `tools`. Per agent: `name`, `function` (`description`, `parameters` with
`type`/`properties`/`required`), `instructions`, `tools`. Nothing else. The nsdeploy-only `cruse` block is deliberately
left out (the build prints a warning for it).

## Validation steps and results (run 2026-12-17)

| Step | Command | Result |
| --- | --- | --- |
| TypeScript compiles (strict) | `npm run build:ts` | pass |
| Reference build/validator, check mode | `npm run check:network` | pass, one deliberate warning (no `cruse` block) |
| Public-artifact checks: files present and parse, manifest references resolve, CORS lines in `_headers`, runtime unchanged by SHA-256, secret scan, **no demo or fixture data in `public/`**, empty initial state, data format documented | `npm run check:public` | 36/36 pass |
| Unit and integration tests (planner, data validator, holds, agent graph through the reference runner with a scripted model and the runtime's `browser://mock`, empty state) | `npm run test:unit` | 41/41 pass |
| Everything above | `npm test` | pass |
| Local server headers (`scripts/serve.mjs` applies `_headers`) | `curl -I` on manifest, network, worker; traversal probes | CORS and worker CSP present; `..` paths 404 |
| Clean browser session (new origin, empty storage) | manual, in-app browser, `http://127.0.0.1:8092/` | see below |

Clean-browser run, step by step: the page opens in the empty state with nothing in storage. The runtime boots (3/3
further reloads in under 0.7 s) with 6 site actions connected and the real BYOK router selected. "API key required"
is shown. Loading the empty template is refused with 4 path-specific errors. The test fixture was pasted only to
drive the flow; it loads and is saved to this browser only, and a reload restores it. Split pickup and the time
calculation show correctly. Hold rejected → nothing recorded; hold approved → `DEMO-HOLD-001`; a duplicate is refused
without a dialog. The graph runs in the browser with the runtime's mock passed in from the console: all 3 agents ran,
23 model calls, no dialog, request unchanged. Sending a chat message without a key gives a clear setup message and
makes no request to any other origin. Removing an item via the page recomputes the plan. **Clear my data** returns to
the empty state and empties storage. No console errors. The 375 px mobile layout was checked.

### Spec §3.1 / §5 behaviours and where they are covered

- Parse and validate before any model call: runtime validator; `tests/agents.test.mjs`.
- Local site actions with validated arguments; show the destination and arguments before an irreversible operation:
  `request_demo_hold` is `irreversible`, and GearBridge's dialog shows the destination desks, items, times, data
  source, origin and the exact call. Tests cover rejected arguments and the dialog content.
- Fail closed and report unavailable capabilities: tests for stock-feed outage, walking-time outage and no data.
- Report outcomes accurately: tests for `succeeded`, `cancelled` (rejected hold) and site refusals.
- User-owned writes: the runtime, not the model, asks; the hold is refused if the plan version changed after review.
- Keys out of public files: secret scan over every public file; no key was used anywhere.

## What judges will see (default router decision)

The manifest now uses the reference examples' setting: `llm_router.base_url` = `https://api.openai.com/v1`,
`mock: false`, BYOK router the same.

- **A judge with no key:** the full deterministic planner, once they load desk data, and the agent network loaded
  ("3 agents, 6 site tools", "API key required"). The chat explains that it needs their key and sends nothing.
- **A judge with a key:** real agent answers in the browser, using their router and key.
- **Your video:** must show the chat working with your key (set up off-camera), on your real data.

Why not the keyless mock default any more: with no shipped data, a keyless mock run can only call tools that answer
"no desk data loaded". Even with data, the mock's reply is a raw JSON dump, which looks broken and could be read as a
misleading "answer". The real-router default matches the reference examples and is honest about what a key-less
visitor can do. To go back, set `base_url` to `browser://mock`, `mock: true` and `deployment.browser_mock: true`, then
run `npm test`.

## Gaps, unverified parts and known limits

1. **No real-model run.** No API key was used, so the BYOK path (spec §4; §6 "if BYOK is offered, also demonstrate the
   user-selected path") is unverified. Check it yourself with a new low-limit key before recording.
2. **No data ships, so a judge must load data to see a plan.** The rules say judges may judge from the video,
   description and screenshots alone, but anyone who opens the URL sees the empty state first. Your text description
   must say how to load data (see `SUBMISSION_CHECKLIST.md`).
3. **Hosted on GitHub Pages; CORS verified, other headers not possible.** Every public file is served with
   `Access-Control-Allow-Origin: *`. The sandbox worker's CSP from `_headers` is not sent, because Pages has no custom
   headers; GearBridge declares no coded tools, so the worker never runs. All the account's Pages sites share the
   origin `notme22221.github.io`, so their `localStorage` is shared too (see `HOSTING.md`); spec §4 warns that a BYOK
   key is exposed to other scripts on the same origin.
4. **Cross-site interop is not built.** Spec §6 lists loading a peer network from a second origin, key isolation from
   the peer and private-context filtering. GearBridge publishes `peer_policy: closed` and calls no peers. Not
   demonstrated.
5. **`write` actions run without a dialog in this runtime.** The 0.1.0 runtime only confirms `irreversible`.
   GearBridge's only `write` is `remove_item`, which the visitor can undo on the page by adding the item back. The spec
   (§3.1) asks for a review before writes; this is the runtime's documented gap, not changed here.
6. **Every agent sees every `website_*` tool** (runtime limit). The stock and hours agents are scoped by their
   instructions only.
7. **Spec links that could not be read.** At `0.1.0`, the "Neuro SAN HOCON" link in the §1 table and the
   "runtime-supported router" link in §4 point at a private SharePoint document. The public Neuro SAN reference
   (§2, §8) was used instead; nothing was assumed from the private document.
8. **Item ids are not schema enums.** The catalogue is empty until the visitor loads data, so ids are validated by the
   site (unknown ids are refused and nothing changes), not by the runtime's schema check.
9. **Desk data is stored in the visitor's `localStorage`** for this site, until they press **Clear my data**. It is
   sent to an LLM provider only if they set one up and chat.
10. **Newer tooling not run.** `check_partner.mjs` and `serve_site.mjs` exist only in tags after `0.1.0`.

Fixed during review: the earlier "runtime stalls on load" problem was Python's `http.server` (listen backlog 5)
resetting connections on Windows during the ES-module burst. `npm run serve` now uses `scripts/serve.mjs`. Real static
hosts are not affected.
