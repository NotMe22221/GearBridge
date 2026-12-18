# Screenshot list (take these yourself, from the hosted site or http://127.0.0.1:8090/)

Use a 1366×900 or larger window and **your own real desk data**. Only show desk names, rooms and counts you are
allowed to make public. Never show the BYOK key field with a value in it.

1. **Empty state.** First visit, nothing loaded: "No desk data loaded" and the "No desk data yet" card. Shows
   GearBridge ships no invented data.
2. **Validation.** Paste a deliberately broken copy of your JSON (for example a closing time of `5pm`) and press
   Load. Show the red list of path-specific errors and "Nothing was changed".
3. **Your data loaded.** The data status line with your desks and source, plus the "Your stock and hours" table.
4. **Split pickup plan.** A request that needs two desks: "Split pickup", each stop with its time-calculation lines
   and sources.
5. **Missed closing time.** Move the start time later until one desk can't be reached. Show "Partly feasible" and the
   "Not included, and why" box with the calculation.
6. **Remove and recompute.** Click Remove on an item and show the new plan and "Plan recomputed (version N)".
7. **Approval dialog.** Click "Request demo hold…": Destination, each stop, Plan version, Data source, "What this
   is", and the LOCAL DEMO badge. Optionally expand "Exact call".
8. **Recorded demo hold.** The DEMO-HOLD-001 card after "Record demo hold".
9. **Unavailable tool.** Tick "Walking-time service offline": "Tool unavailable" and the disabled hold button.
10. **Agent chat.** With your key set up (key field closed or hidden), a question, the reply and the agents panel.
11. **Public files.** `agent-manifest.json` and `gearbridge.network.json` opened in the browser.
