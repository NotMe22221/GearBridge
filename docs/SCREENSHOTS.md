# Screenshot list (take these yourself, from the hosted site or http://127.0.0.1:8090/)

Use a 1366×900 or larger window and **your own real desk data**. Only show desk names, rooms and counts you are
allowed to make public. Never show the BYOK key field with a value in it.

1. **Empty state.** First visit, nothing loaded: "No desk data loaded" and the "No desk data yet" card. Shows
   GearBridge ships no invented data.
2. **Quick entry.** The 0 · Your desks form with your desks and stock typed in, right after pressing **List missing
   walking times**.
3. **Validation.** Change one closing time to `5pm` and press **Build plan data**: the red list naming the desk and
   field, and "Nothing was changed".
4. **Your data loaded.** The data status line with your desks and source, plus the "Your stock and hours" table.
5. **Split pickup plan.** A request that needs two desks: "Split pickup", the timeline bar, "Tightest margin", and
   each stop with its time-calculation lines and sources.
6. **Missed closing time.** Move the start time later until one desk can't be reached. Show "Partly feasible" and the
   "Not included, and why" box with the calculation.
7. **Remove and recompute.** Click Remove on an item and show the new plan and "Plan recomputed (version N)".
8. **Approval dialog.** Click "Request demo hold…": Destination, each stop, Plan version, Data source, "What this
   is", and the LOCAL DEMO badge. Optionally expand "Exact call".
9. **Recorded demo hold.** The DEMO-HOLD-001 card after "Record demo hold".
10. **Unavailable tool.** Tick "Walking-time service offline": "Tool unavailable" and the disabled hold button.
11. **Agent chat.** With your key set up (key field closed or hidden), a question, the reply and the agents panel.
12. **Public files.** `agent-manifest.json` and `gearbridge.network.json` opened in the browser.
