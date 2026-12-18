# GearBridge demo video: script (about 90 seconds)

**Read this in your own voice.** The Devpost Overview requires the explanation to be by the entrant and "not AI
generated", so no synthetic narration was made. Rephrase freely: the words only need to be true and yours. About 220
words at a calm pace comes to about 90 seconds.

Record on the live site, https://notme22221.github.io/GearBridge/, in a clean browser profile at 1366×900 and 110–125 %
zoom. The input is in `video/example-input.local.txt` (not committed). Keep an **EXAMPLE DATA** label on screen
whenever that input is visible, and say it out loud once. Set up your own low-limit key in the settings off-camera,
and keep the key field closed.

| # | Time | On screen | You say (suggested) |
| --- | --- | --- | --- |
| 1 | 0:00–0:08 | Title card: "GearBridge: one walk, every item, before the desks close". Then the plan already showing the **Split pickup** chip and timeline | "I need two wireless mics and a tripod before 5. No single campus desk has both. GearBridge's agents just planned a split pickup, and here's how." |
| 2 | 0:08–0:22 | Clear my data → empty state → paste the example lines into **0 · Your desks** → press **List missing walking times**, type the minutes → **Build plan data**. Overlay: **EXAMPLE DATA, typed for this video** | "The site ships empty. It only uses desks you enter: hours, checkout time, what each desk has and when it was checked. This is example input for the video. It even lists the walking times it still needs." |
| 3 | 0:22–0:40 | Add Wireless mic × 2, then Tripod × 1. Zoom on the timeline and Stop 1's maths | "The media desk has two mics but no tripod. The makerspace has tripods but one mic. So: media desk first, because it closes at five. Leave 4:10, twelve-minute walk, ready at 4:32, twenty-eight minutes to spare. Every number shows its maths and its source." |
| 4 | 0:40–0:50 | Change the start time to 4:45. Zoom on "Not included, and why" | "If I can only leave at 4:45, I'd reach the media desk at 4:57, with checkout done at 5:07, after closing. GearBridge says so instead of guessing." |
| 5 | 0:50–1:08 | Back to 4:10. Chat: "Can I get everything on my list today, and in what order?" Show the agents panel and the reply | "In the chat, a coordinator agent asks a stock agent and an hours-and-travel agent, then calls the page's own planner. It all runs in my browser from public JSON, on the agentic web spec, with my own key." |
| 6 | 1:08–1:22 | Chat: "Hold the current plan for me." The dialog opens: point at Destination and the exact call. Press **Don't hold**, then repeat and approve | "Anything that can't be undone asks me first, in a dialog the page controls, not the model. Rejecting records nothing. And it's a local demo hold: nothing real is booked." |
| 7 | 1:22–1:30 | End card: the live URL, "Stage 1 conformance: PASS", "Apache-2.0 · github.com/NotMe22221/GearBridge" | "GearBridge: open, checkable pickup planning for anyone who borrows gear. Thanks for watching." |

Before you upload, check that:

- it is under 2:00 and shows the real site running in a browser;
- the EXAMPLE DATA label is visible whenever the example input is;
- no key, no third-party logos (keep the provider settings closed), and no music you don't own;
- it is public on YouTube, and the link is in the Devpost form.

## Assets in this folder

- `cards/`: a HyperFrames project with the **title card (0–4 s)** and **end card (4–10 s)**, 1920×1080, silent.
  Checked with `hyperframes check` and frame snapshots. Not rendered yet, because FFmpeg is not installed on this PC.
  After installing FFmpeg (`winget install --id Gyan.FFmpeg -e`), from `video/cards/`:

  ```powershell
  $env:HYPERFRAMES_BROWSER_PATH = "C:\Program Files\Google\Chrome\Application\chrome.exe"
  node "$env:USERPROFILE\.claude\skills\hyperframes\scripts\plugin-cli.mjs" render --end 4 -o ..\title-card.mp4
  node "$env:USERPROFILE\.claude\skills\hyperframes\scripts\plugin-cli.mjs" render --start 4 -o ..\end-card.mp4
  ```

  The MP4s are kept out of git. Cut them in front of and after your screen recording.
- `captions.srt`: draft English captions from the suggested lines above, timed to the table. Re-time them, or let
  YouTube auto-sync them, after you record, and change any line you said differently.
- `example-input.local.txt`: the example desks to paste on camera. Not committed.
