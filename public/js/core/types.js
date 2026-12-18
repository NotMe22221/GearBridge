// Shared data shapes for GearBridge. Everything here is plain JSON so it can cross
// the browser runtime's action boundary (which deep-copies results through JSON).
// GearBridge ships with NO desk data: the visitor enters or imports their own, and
// src/core/dataset.ts validates it into a DeskData.
export {};
