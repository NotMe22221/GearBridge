# 90-second walkthrough: what to show, in order

This is a cue sheet of **actions and timings**. A fuller line-by-line version with suggested words is in
`video/SCRIPT.md`. Say it in your own words; the rules require you to
explain the project yourself (no AI-generated narration). Keep the whole video under 2:00.

Before recording:

- `npm test`, then `npm run serve` (or use your hosted URL).
- Have your **real** desk data JSON ready in a file, and decide which request shows a split pickup and which start time
  shows a missed closing time with your data. Rehearse once.
- Set up a new, low-limit key in **BYOK / router settings** off-camera, collapse the settings panel, and delete the
  profile after recording.
- Press **Clear my data** so the video starts from the empty state. Zoom the browser to 110–125 %.

| Time | On screen | You do | Point to make (in your words) |
| --- | --- | --- | --- |
| 0:00–0:10 | Empty state | Show the page as a first visitor sees it | The problem (several desks, different hours, one trip) and that it ships no invented data |
| 0:10–0:20 | 0 · Your desks | Type your desks in the quick-entry form (or import JSON), press **List missing walking times**, then **Build plan data** | Your own data, validated field by field; it stays in this browser |
| 0:20–0:35 | Request and plan | Add the items, point at Stop 1 / Stop 2, one calculation line and the sources line | Split pickup; earlier-closing desk first; every time comes with its maths and source |
| 0:35–0:45 | Stock table and start time | Point at a not-fresh or out-of-service cell, then move the start time later | Stale or broken stock is never planned on; a missed closing time is shown with its calculation |
| 0:45–0:55 | Request list | Remove an item, or ask the chat to drop it | The plan recomputes immediately |
| 0:55–1:10 | Chat | Ask "Can I get everything on my list today, and in what order?" | A coordinator calls a stock agent and an hours-and-travel agent, all running in this tab from public JSON, with your own key |
| 1:10–1:25 | Approval dialog | Ask "Hold the current plan for me." (or click Request demo hold), read the destination, click **Don't hold**, then do it again and approve | You see the destination and exact details first; rejecting records nothing; nothing real is booked |
| 1:25–1:30 | Walking-time toggle | Tick "Walking-time service offline" | It fails closed instead of guessing |

Optional closer if time allows: open `agent-manifest.json` and `gearbridge.network.json` in a tab, to show that anyone
can read and reuse the network.

Do not show: a key, the key field with a value, or data you are not allowed to make public.
