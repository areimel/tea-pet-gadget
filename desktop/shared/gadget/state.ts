/**
 * The state of the virtual gadget and the tea session's transitions, as the firmware has them
 * (lib/timer/src/Session.h, src/screens/TimerPage.cpp). Pure; time is a millisecond clock passed in.
 */
import type { GadgetTea } from "./teas";

export type SessionState = "idle" | "steeping" | "paused" | "steepDone" | "between" | "done";
/** What the device does here that the gadget leaves out, for the UI to word. */
export type NotSimulated = "startMenu" | "mute";

export interface GadgetState {
  page: "timer" | "picker";
  session: SessionState;
  /** Index of the selected tea. */
  tea: number;
  /** Index of the tea the picker is showing. */
  view: number;
  /** 0-based: the steep running, just finished, or next to start. */
  steep: number;
  almost: boolean;
  /** Steeping: the time at which elapsed was 0. */
  runFrom: number;
  /** Paused: elapsed when paused. */
  frozen: number;
  /** When the end-of-steep alert started; only meaningful in steepDone. */
  alertAt: number;
  /** The last button gesture (or jump); idle time counts from here. */
  activeAt: number;
  asleep: boolean;
  /** A was clicked once and may still become a double click. */
  pendingA: number | null;
  /** A is being held down (only when the caller reports `downA`). */
  downA: number | null;
  /** The held A became a long press, so its release is not a click. */
  heldA: boolean;
  /** Set by the last gesture when the device would have done something the gadget does not. */
  notSimulated: { what: NotSimulated; at: number } | null;
}

/** The firmware's Session::kAlmostReadyMs. */
export const ALMOST_READY_MS = 10000;
/** How long one play of the alert sounds: the longer of Jingles.h's melody and vibration. */
export const ALERT_PLAY_MS = 1500;

export function newGadget(now: number, tea = 0): GadgetState {
  return {
    page: "timer", session: "idle", tea, view: tea, steep: 0, almost: false, runFrom: 0, frozen: 0, alertAt: 0,
    activeAt: Math.floor(now), asleep: false, pendingA: null, downA: null, heldA: false, notSimulated: null,
  };
}

/** The firmware shows the first tea when the selected index is out of range. */
export const teaIndex = (index: number, teas: readonly GadgetTea[]): number => (index >= 0 && index < teas.length ? index : 0);

export function currentTea(s: GadgetState, teas: readonly GadgetTea[]): { tea: GadgetTea; steep: number } | null {
  const tea = teas[teaIndex(s.tea, teas)];
  // A tea edited mid-session may have lost steeps; the device cannot, so stay on the last one.
  return tea ? { tea, steep: Math.min(s.steep, tea.steeps.length - 1) } : null;
}

export function remainingMs(s: GadgetState, teas: readonly GadgetTea[], now: number): number {
  const at = currentTea(s, teas);
  if (!at) return 0;
  const total = at.tea.steeps[at.steep]! * 1000;
  switch (s.session) {
    case "idle":
    case "between": return total;
    case "steeping": return Math.max(0, total - (Math.floor(now) - s.runFrom));
    case "paused": return Math.max(0, total - s.frozen);
    default: return 0;
  }
}

/** The end-of-steep jingle and vibration would be going on (AlertOutput::ringing). */
export function ringEnd(s: GadgetState): number {
  const { alertRepeatMs, alertPlays } = __PROJECT__.timing;
  return s.alertAt + (alertPlays - 1) * alertRepeatMs + ALERT_PLAY_MS;
}
export const ringing = (s: GadgetState, now: number): boolean => s.session === "steepDone" && now < ringEnd(s);

const finishSteep = (s: GadgetState, now: number): GadgetState => ({ ...s, session: "steepDone", alertAt: now });
const endSession = (s: GadgetState): GadgetState => ({ ...s, session: "idle", steep: 0 });

/** Session::update: the almost-ready flag and the end of a steep. */
export function advanceSession(s: GadgetState, teas: readonly GadgetTea[], now: number): GadgetState {
  if (s.session !== "steeping") return s;
  const at = currentTea(s, teas);
  if (!at) return s;
  const total = at.tea.steeps[at.steep]! * 1000;
  const left = remainingMs(s, teas, now);
  if (left === 0) return finishSteep(s, now);
  if (!s.almost && total > ALMOST_READY_MS && left <= ALMOST_READY_MS) return { ...s, almost: true };
  return s;
}

const notSimulated = (s: GadgetState, what: NotSimulated, now: number): GadgetState => ({ ...s, notSimulated: { what, at: now } });

/** A: TimerPage::onPrimary, TeaPickerPage::onPrimary. */
export function primary(s: GadgetState, teas: readonly GadgetTea[], now: number): GadgetState {
  if (s.page === "picker") {
    const tea = teaIndex(s.view, teas);
    return { ...s, page: "timer", tea };
  }
  switch (s.session) {
    case "idle":
    case "between": return { ...s, session: "steeping", runFrom: now, almost: false };
    case "steeping": return { ...s, session: "paused", frozen: now - s.runFrom };
    case "paused": return { ...s, session: "steeping", runFrom: now - s.frozen };
    case "steepDone": {
      const at = currentTea(s, teas);
      if (!at) return s;
      return at.steep + 1 >= at.tea.steeps.length ? { ...s, session: "done" } : { ...s, session: "between", steep: at.steep + 1 };
    }
    case "done": return endSession(s);
  }
}

/** Double-click A: TimerPage::onExtra. */
export function extra(s: GadgetState, now: number): GadgetState {
  if (s.page === "picker") return s;
  if (s.session === "idle") return notSimulated(s, "mute", now);
  return s.session === "steeping" || s.session === "paused" ? finishSteep(s, now) : s;
}

/** B: the picker from the timer's home screen, else the next tea in the picker. */
export function next(s: GadgetState, teas: readonly GadgetTea[]): GadgetState {
  if (s.page === "picker") return { ...s, view: (s.view + 1) % Math.max(1, teas.length) };
  return s.session === "idle" ? { ...s, page: "picker", view: teaIndex(s.tea, teas) } : s;
}

/** Hold B: leave the picker, or end the session; from the home screen, the Start Menu. */
export function back(s: GadgetState, now: number): GadgetState {
  if (s.page === "picker") return { ...s, page: "timer" };
  return s.session === "idle" ? notSimulated(s, "startMenu", now) : endSession(s);
}

/** A+B: the Start Menu from anywhere, which ends a running session. */
export function home(s: GadgetState, now: number): GadgetState {
  return notSimulated({ ...endSession(s), page: "timer" }, "startMenu", now);
}
