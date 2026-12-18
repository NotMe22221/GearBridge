// The one page object for this tab. The page script and the actions module both import
// this file by the same URL, so they share one state. It starts empty: no desk data
// ships with GearBridge.

import { GearBridgeStore } from "../core/store.js";

export const page = new GearBridgeStore();
