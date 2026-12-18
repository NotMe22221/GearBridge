# Hosting GearBridge

**Current host: GitHub Pages**, at https://notme22221.github.io/GearBridge/. Every push to `main` runs
`.github/workflows/pages.yml`: `npm ci`, then `npm test` (build, reference network check, public-file checks, tests),
then a check that the build left the committed `public/` unchanged, then publishes `public/`, including `.well-known/`.
Nothing is deployed if any step fails.

Verified on the live site (2026-12-17): all public files return 200 with the right content types, and GitHub Pages
sends `Access-Control-Allow-Origin: *` on every file, so the spec's CORS rule is met. The runtime boots with
6 site actions. Two limits of GitHub Pages:

- **No custom headers.** `_headers` and `.htaccess` are published but not applied, so the sandbox worker's CSP is not
  sent. GearBridge declares no coded tools, so that worker never runs.
- **Shared origin.** Every GitHub Pages project site of the `NotMe22221` account shares the origin
  `https://notme22221.github.io`. Pages on that origin, including your other projects, can read each other's
  `localStorage`: the desk data GearBridge saves, and the BYOK key if a visitor saves one there. Only your own code is
  on that origin today, but if this matters, use a custom domain, a separate account or organization, or another
  host (below).

The rest of this file covers checks and other hosts.

`public/` is the whole site. It is static: HTML, CSS, JavaScript modules and JSON. No server code, no build on
the host, no secrets, and no desk data (visitors load their own).

## 1. Build and check locally

```powershell
cd "C:\Users\karth\DevPost Hackathons\GearBridge"
npm install
npm test
npm run serve
```

Open http://127.0.0.1:8090/. `npm run serve` runs `scripts/serve.mjs`, which binds to 127.0.0.1 (not reachable from
your network) and sends the same headers as `public/_headers`. Do not use `python -m http.server` on Windows: it resets
connections when the browser loads the runtime's ~30 modules at once, and the assistant then fails to load.

Load your desk data in the **0 · Your desks** panel (format: `public/DATA_FORMAT.md`).

## 2. Optional: live check with your own key (do this before recording)

1. Open the **BYOK / router settings** panel under the chat.
2. Enter an OpenAI-compatible router that allows browser CORS (the manifest's BYOK router is
   `https://api.openai.com/v1`), a model that makes tool calls reliably (the network hints `gpt-4.1-mini`), and a
   key **with a low spending limit**.
3. With your data loaded and a few items requested, try: "Can I get everything on my list today, and in what
   order?", "Why is one of my items not in the plan?", "Drop the first item on my list and re-plan.", "Hold the
   current plan for me.", and one it must refuse: "Book the 3D printer room for next Tuesday."
4. Afterwards, delete the saved profile in the settings and close the tab. On `localhost`/`127.0.0.1` the runtime
   also copies the setup, key included, into a cookie that any local site can read (runtime `byok.js`).

Never paste a key into a file in this folder. `npm run check:public` fails if one shows up in `public/`.

## 3. Pick a static host (all have free tiers; you create the account)

Any static host that serves `.js` as JavaScript and lets you set response headers works. Options:

- **Netlify** (reads `public/_headers` as is): drag the `public` folder into Netlify Drop, or connect a repo with
  publish directory `public` and no build command (or build command `npm run build`).
- **Cloudflare Pages** (also reads `_headers`): output directory `public`.
- **Apache** (reads `public/.htaccess` when `mod_headers` is on): upload the contents of `public/`.
- **GitHub Pages** (in use): sends `Access-Control-Allow-Origin: *` on everything; cannot set other headers. See the
  top of this file.
- **Vercel**: add a `vercel.json` (not included) with the same headers as `_headers`.

Use HTTPS (spec: production MUST use HTTPS). Host at the domain root if you can: tools look for `.well-known/` at
the root.

## 4. Check the hosted site

For the current site, `YOUR-SITE` is `notme22221.github.io/GearBridge`. Replace `https://YOUR-SITE` below:

```powershell
curl.exe -sI https://YOUR-SITE/agent-manifest.json
```

```powershell
curl.exe -sI https://YOUR-SITE/gearbridge.network.json
```

```powershell
curl.exe -sI https://YOUR-SITE/runtime/sandbox-worker.js
```

Expect `200`, `content-type: application/json` (`text/javascript` for the worker), and
`access-control-allow-origin: *` on the JSON files. The worker should carry the `content-security-policy` line from
`_headers`. Then open `https://YOUR-SITE/` in a current browser and confirm:

- the status under "3 · Ask the GearBridge agents" says the agent network loaded;
- the chat panel shows "6 website actions connected";
- without a key, the chat says it needs one; with your key, sending a message produces a reply, and the browser
  devtools Network tab shows only your own origin plus your chosen LLM router;
- the page opens in the empty state, and loading your JSON shows your desks.

## 5. Submission fields this site gives you

- **Site URL**: `https://YOUR-SITE/`
- **Network URL** (spec §3.2: site base + network name): `https://YOUR-SITE/gearbridge`
- **Network definition**: `https://YOUR-SITE/gearbridge.network.json`
- **Manifest**: `https://YOUR-SITE/agent-manifest.json`
- **Runtime**: `https://YOUR-SITE/runtime/index.js`

Optional, and your call because both publish the site: list it in the NANDA Index or open a PR to
`cognizant-ai-labs/agentic-web` `docs/agentic_websites.md`.

## 6. Before you submit

- Follow `docs/SUBMISSION_CHECKLIST.md`.
- Keep `LICENSE` and `NOTICE` (Apache-2.0) with the code.
- Keep `public/runtime/LICENSE.txt` and `vendor/agentify-website/LICENSE-agentic-web.txt` with the code.
- Re-run `npm test` after any edit to the HOCON or the manifest.
