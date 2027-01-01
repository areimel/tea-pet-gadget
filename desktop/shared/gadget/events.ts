/**
 * The buttons and the clock: click, double click and long press as lib/input/src/Gesture.h tells them
 * apart, and the idle dimming of src/App.cpp. Every event returns the new state.
 */
import * as session from "./state";
import type { GadgetState } from "./state";
import type { GadgetTea } from "./teas";

type Teas = readonly GadgetTea[];

/** A gesture restarts the idle time; one that wakes a dimmed screen does nothing else. */
function gesture(s: GadgetState, now: number, act: (s: GadgetState) => GadgetState): GadgetState {
  const fresh = { ...s, activeAt: now, notSimulated: null };
  return s.asleep ? { ...fresh, asleep: false } : act(fresh);
}

function idle(s: GadgetState, now: number): GadgetState {
  // A running or paused steep, and a ringing alert, keep the screen bright.
  if (s.asleep || s.session === "steeping" || s.session === "paused") return s;
  const from = s.session === "steepDone" ? Math.max(s.activeAt, session.ringEnd(s)) : s.activeAt;
  return now - from >= __PROJECT__.timing.idleTimeoutMs ? { ...s, asleep: true } : s;
}

/** Call often (every animation frame will do). Returns the same object when nothing changed. */
export function tick(s: GadgetState, teas: Teas, at: number): GadgetState {
  const now = Math.floor(at);
  const { doubleClickMs, longPressMs } = __PROJECT__.timing;
  let out = s;
  if (out.downA !== null && now - out.downA >= longPressMs) {
    // Long press on A does nothing yet, but it drops a pending click and wakes the screen.
    out = gesture({ ...out, downA: null, pendingA: null, heldA: true }, now, (x) => x);
  }
  const { pendingA, downA } = out;
  // A second press that began in time is awaited, however long it is held.
  if (pendingA !== null && now - pendingA >= doubleClickMs && (downA === null || downA - pendingA >= doubleClickMs)) {
    out = gesture({ ...out, pendingA: null }, now, (x) => session.primary(x, teas, now));
  }
  return idle(session.advanceSession(out, teas, now), now);
}

/** Optional: A went down. Lets a long press and a held second click behave as on the device. */
export function downA(s: GadgetState, teas: Teas, at: number): GadgetState {
  const now = Math.floor(at);
  return { ...tick(s, teas, now), downA: now, heldA: false };
}

/** A was clicked (released). It acts only after the double-click time, through `tick`. */
export function pressA(s: GadgetState, teas: Teas, at: number): GadgetState {
  const now = Math.floor(at);
  const out = tick(s, teas, now);
  if (out.heldA) return { ...out, heldA: false };
  if (out.pendingA === null) return { ...out, pendingA: now, downA: null };
  return gesture({ ...out, pendingA: null, downA: null }, now, (x) => session.extra(x, now));
}

/** Any other gesture: time passes first, so a click already due acts before it. */
function control(s: GadgetState, teas: Teas, at: number, act: (s: GadgetState, now: number) => GadgetState): GadgetState {
  const now = Math.floor(at);
  return gesture(tick(s, teas, now), now, (x) => act(x, now));
}

/** A whole double click at once (a caller with its own control for it). */
export const doubleA = (s: GadgetState, teas: Teas, now: number): GadgetState =>
  control({ ...s, pendingA: null, downA: null }, teas, now, session.extra);
export const pressB = (s: GadgetState, teas: Teas, now: number): GadgetState =>
  control(s, teas, now, (x) => session.next(x, teas));
export const holdB = (s: GadgetState, teas: Teas, now: number): GadgetState => control(s, teas, now, session.back);
/** A+B together: neither button also acts on its own. */
export const pressBoth = (s: GadgetState, teas: Teas, now: number): GadgetState =>
  control({ ...s, pendingA: null, downA: null }, teas, now, session.home);
