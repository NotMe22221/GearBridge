# Devpost submission text (draft: edit it into your own words before pasting)

Judges read the form first, then watch the video, then try the site, and they can search entries by keyword. Keep the
keywords below. Replace anything in [brackets]. Delete any sentence you can't stand behind.

---

**Project name:** GearBridge

**Tagline:** Three browser-run agents plan one walk that collects your borrowed gear from several campus desks before
they close, with the maths for every stop.

**Site URL:** https://notme22221.github.io/GearBridge/
**Network URL:** https://notme22221.github.io/GearBridge/gearbridge
**Code:** https://github.com/NotMe22221/GearBridge (Apache-2.0)

## Inspiration

[One or two sentences in your own words: when you or someone you know needed gear from two desks and ran into
closing times or stale stock.]

## What it does

GearBridge is an open agentic website for borrowing equipment from campus loan desks. You enter the desks you
actually use (hours, checkout time, stock with the time it was checked, walking times) in a one-line-per-desk form.
GearBridge ships with no invented data. Then you list what you need. When no single desk has everything, GearBridge
plans a **split pickup**: the order that beats each closing time, a to-scale timeline, and the time calculation and
source for every stop, such as "leave 4:10 PM + 12 min walk = arrive 4:22 PM; checkout 10 min; 28 min before closing".
Items that can't make it are listed with the reason: stale count, out of service, none left, or closing time missed.

In the chat, a **coordinator agent** delegates to a **stock agent** and an **hours-and-travel agent**, then builds the
plan with the page's own tools. Ask why an item was left out, drop an item and re-plan, or ask it to hold the plan.
A hold is a **local demo hold**: a page-owned dialog shows the destination desks, items, times and the exact call,
and nothing is booked anywhere.

## How we built it

- Open agentic web spec at tag 0.1.0 (MVP Profile 0.2): a public Neuro SAN network (`gearbridge.network.json`),
  `agent-manifest.json`, `links.json` and `.well-known` discovery files, run in the browser by the agentic-web
  reference runtime (unmodified, verified by SHA-256 on every build).
- TypeScript for the planner, the data validator and six **registered site actions** with validated arguments and
  declared effects (read, write, irreversible).
- **BYOK**: any OpenAI-compatible router and key, sent only to that router.
- Static hosting on GitHub Pages, deployed only after the build, the reference network check, 36 public-file checks
  and 47 tests pass. The official Stage 1 script, `conformance/check_site.mjs`, returns **PASS** on the live URL.

## Security

The model proposes and the page decides. Arguments are schema-checked, then checked by the site's own rules. The only
irreversible action needs the visitor's approval in a page-owned dialog, and is refused if the plan changed since
review. Tool results are treated as data, not instructions (prompt-injection resistance). Text the visitor enters is
length-limited and rendered as text only. Missing or stale inputs fail closed. No keys are stored in the site, no
third-party origins are contacted, and visitor data stays in their browser.

## Challenges

[Your words. Candidates: making the time maths explainable rather than a black box; failing closed on stale stock;
keeping a model from acting without the visitor's approval.]

## What's next

Desks publishing their own GearBridge-style agent networks, so a student's GearBridge could load each desk's live
stock as a peer network (spec §3.2) instead of typed counts; real reservations behind each desk's own
authentication.

## AI use and disclosure

Code, tests and docs were written with help from Claude (Anthropic), as `AI_USE_LOG.md` in the repo records. The video
is narrated by me in my own voice. [If you change this, say exactly what was used.]

**Keywords:** open agentic web, multi-agent, browser runtime, Neuro SAN, BYOK, site actions, human approval, split
pickup, campus equipment, loan desk, closing time, prompt-injection resistance, fail closed, conformance PASS
