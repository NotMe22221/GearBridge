# Judging review (2026-12-17)

Sources, re-read today in a browser: the Devpost Overview (criteria, requirements, prizes), the Official Rules, the
Updates page, and the **Dec 17 office-hour FAQ**. The FAQ says where it and the rules differ, the rules apply.

## How judging works

- **Stage 1 (pass/fail):** judges run `node conformance/check_site.mjs <URL>` from the agentic-web repo on the exact
  submitted URL. **GearBridge: PASS** on https://notme22221.github.io/GearBridge/ (all file checks; page checks P1, P3,
  P5 and P6 pass; P2 skipped without a key). P4 was a WARN, because the 0.1.0 runtime doesn't publish which actions are
  irreversible. Fixed in this pass by declaring `actions.effects` in the manifest. Re-run after deploy: see the end.
- **Stage 2:** four equally weighted criteria. Judges read the form, then watch the video, then try the site. They
  search by keyword. They value useful real-world ideas over technical demos, **security and injection resistance
  "matter a lot"**, unique use cases earn extra points, and coffee-shop and pizza clones stand out less.
- **Prizes:** 1st $5,000 + $1,500 Otari credit, 2nd $3,000, 3rd $2,000, plus swag. No category prizes. The employee
  prize doesn't apply.

## Scores (honest, out of 10, before and after this pass)

| Criterion | Before | After | Current strength | Biggest remaining gap | Change that would raise it most |
| --- | --- | --- | --- | --- | --- |
| Technological implementation | 6.5 | 7.5 | Stage 1 PASS; strict validation; 47 tests; CI gate; runtime verified by hash; effects declared | No peer or partner networks (the spec's headline interop, §3.2 and §6); no real-model run verified; CRUSE generative UI off | Show one consented peer load. The FAQ allows partner sites on separate base paths of the same host |
| Design | 5 | 6.5 | Quick-entry form with "list missing walking times"; to-scale timeline; tightest margin in the headline; clear failure messages | A judge who opens the URL must type desk data before seeing anything. Nothing demonstrates itself | A labelled "example scenario" button. The FAQ explicitly allows labelled synthetic data and says a walkthrough helps, but your no-demo-data rule forbids it. Your call |
| Potential impact | 5 | 5.5 | A specific, real pain (multi-desk pickup before closing) for a named audience; README and Devpost text now say so | No evidence of real use: no real desks, no user, no community contribution | Show your own campus desks (with permission) in the video. Post the site in the repo's "Show and tell" and on the agentic-websites list |
| Quality of the idea | 6 | 6.5 | Unique use case (no other loan-desk planner is likely); the agents explain feasibility instead of chatting; human-approved holds | The agents mostly wrap a deterministic planner, which some judges may read as "thin agentic" | In the video, show a what-if only the chat makes easy ("I can only leave at 4:45, what do I lose?"), and say why the maths is deterministic (trust) while the agents handle language |

Overall: a credible mid-to-upper-field entry with clean conformance and a strong security story. Pick-up-and-play is
weak because no data ships, and the spec's peer interop is missing.

## Changes made in this pass

1. **First 10 seconds:** the data panel opens with a quick-entry form (`Desk | Place | 09:00 | 17:00 | 10` lines)
   instead of a JSON box. **List missing walking times** writes every required pair for you. Errors name the box and
   line ("Stock line 2: no desk called …"). **Edit my loaded data** turns saved data back into lines. JSON import
   stays under a fold. The empty state is now a 3-step guide.
2. **Plan clarity:** a to-scale timeline (walk, wait, checkout, and a dashed marker where each desk closes) above the
   step-by-step maths, and "Tightest margin: 28 min before X closes" in the headline.
3. **Spec:** `actions.effects` in the manifest labels every action as read, write or irreversible, so Stage 1's P4 can
   see which action asks first.
4. **README first screen:** the problem, a one-minute try-it, how it uses the spec, a security section, and the Stage
   1 PASS.
5. **`docs/DEVPOST_TEXT.md`:** a keyword-rich draft of the form, for you to put in your own words.
6. Tests for the quick-entry parser and the timeline data (47 in total).

Not done, deliberately: peer loading (needs partner sites with data, which conflicts with the no-demo-data rule unless
you supply real partner data); an example-scenario button (your rule).

## Top 3 gaps you have to act on

1. **The live site shows nothing until someone types data.** Either accept it, keeping the video carrying the demo
   with your real desks, or allow a clearly labelled example scenario, which the FAQ allows and judges like. Only you
   can change the rule.
2. **No real-model run has been verified.** Judges bring their own keys (OpenAI, Anthropic through a router, or Otari).
   Test the chat once with a new low-limit key, and set `CONFORMANCE_OPENAI_API_KEY` for one Stage 1 run so P2 is
   confirmed (the script sends a single short request).
3. **The video must be yours.** The Overview says the explanation must be by the entrant and "not AI generated". Record
   your own voice over the cue sheet (`video/SCRIPT.md`), on your real desk data, using the live site.
