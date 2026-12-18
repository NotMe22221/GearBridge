# AI use log: GearBridge

Short record of how an AI assistant was used on this entry. Keep it updated as you continue.

| Date | Tool | What it did | What a human must still do |
| --- | --- | --- | --- |
| 2026-12-17 | Claude Code (Claude Opus 5.5), one session | Read the Devpost brief and official rules; confirmed building now is allowed (Submission Period opened Wed Nov 11, 2026, 8:00 pm PT). | Re-read the rules before submitting; they can change. |
| 2026-12-17 | same | Pinned the spec: `cognizant-ai-labs/agentic-web` tag `0.1.0` = commit `e4a8727` (last commit before the period start). Read the MVP spec (Profile 0.2), the agentify-website skill, its runtime README, templates and examples, and the Neuro SAN HOCON reference at `ebcf0ed`. | Decide whether to track later spec tags (0.2.x); see `docs/SPEC_CONFORMANCE.md`. |
| 2026-12-17 | same | Wrote the TypeScript inventory logic, store, site actions, page UI and approval dialog; wrote the HOCON network and manifest; copied the reference runtime and build script unchanged (Apache-2.0). | Review the code. |
| 2026-12-17 | same | Wrote Node tests, a public-artifact checker, and ran local browser checks. | Run a live check with your own low-limit key (not done: no key was used). |
| 2026-12-17 | same | On your decision, removed all demo data from the app and public files. Added a validated JSON import (paste, file, empty template) with an empty state and `DATA_FORMAT.md`. Moved fictional data to `tests/fixtures/` only, with a check that fails if it reaches `public/`. Switched the default router from the runtime's mock to the BYOK OpenAI-compatible router. Replaced the Python dev server, which reset connections on Windows, with `scripts/serve.mjs`. | Supply your own real desk data (see `docs/SUBMISSION_CHECKLIST.md`). |
| 2026-12-17 | same | Pre-submission review: checklist, full build and checks, clean-browser run, secret and claim review, `docs/KEY_FUNCTIONS.md`; updated README, hosting steps, screenshot list and walkthrough cue sheet (actions and timings only). | Record the video yourself, in your own words and voice. No AI narration. Take the screenshots. Host the site. Submit. |
| 2026-12-17 | same | At your request: hosted on GitHub Pages through a workflow that deploys `public/` only after `npm test` passes. Verified the live site, and made the page say so when a file fails to load (seen once right after deploy). | Keep Pages on through judging; consider the shared-origin note in `docs/HOSTING.md`. |
| 2026-12-17 | same | Judging pass: re-read the criteria, rules, updates and the Dec 17 FAQ; ran the official Stage 1 script (`check_site.mjs`, PASS); added the quick-entry form, plan timeline, `actions.effects` labels, README first screen, `docs/JUDGING_REVIEW.md` and `docs/DEVPOST_TEXT.md`. | Edit the Devpost text into your own words. |
| 2026-12-17 | same | Video request: did **not** generate an ElevenLabs narration, because the Devpost Overview requires the entrant's explanation to be "not AI generated" (and your original brief said no generated narration). Wrote `video/SCRIPT.md` for you to read in your own voice, draft `video/captions.srt`, and HyperFrames title and end cards (`video/cards/`, not rendered: FFmpeg missing). No ElevenLabs credits were used, and no music or sound effects. | Record the narration and screen yourself; install FFmpeg to render the cards. |
| 2026-12-17 | same | At your request: created a git repo with your GitHub noreply identity, pushed it to github.com/NotMe22221/GearBridge, made it public, and added the Apache-2.0 `LICENSE` and `NOTICE`. | Keep the repo and site up through judging. |

Pushing to GitHub and hosting on GitHub Pages were done only when you asked.
Not done by the AI: no account creation, submission, spending, or contact with any desk or
booking system. No API key was used. A key pasted into the chat was not used, typed anywhere or saved to any file; it
should be revoked.

The only fictional data is `tests/fixtures/campus.fixture.json`, written by the AI for automated tests. It is labelled
"TEST FIXTURE ONLY" and is not part of the site.
