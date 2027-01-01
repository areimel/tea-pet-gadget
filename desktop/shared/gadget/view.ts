/** What the gadget shows: the input of the screen preview, and the app's own words around it. */
import { clockText, positionText, steepsText, steepText, tempText } from "@tea-pet/screen/timerText";
import type { ScreenHints } from "@tea-pet/screen/types";
import { gadgetHints } from "./hints";
import { currentTea, remainingMs, ringing, teaIndex, type GadgetState, type NotSimulated, type SessionState } from "./state";
import type { GadgetTea } from "./teas";

export type Moment = "waiting" | "steeping" | "nearly" | "ready" | "allDone" | "asleep";
export type GadgetPetState = "idle" | "brewing" | "almost_ready" | "tea_ready" | "session_done" | "sleeping";

export interface GadgetView {
  /** A screen id of the UI contract. */
  screen: string;
  /** Slot name to text, as the page of the device fills them; other slots are empty. */
  slots: Record<string, string>;
  hints: ScreenHints;
  petState: GadgetPetState;
  /** The device has dimmed its backlight; the preview cannot draw that. */
  dimmed: boolean;
  moment: Moment;
  headline: string;
  /** The device would be playing its jingle and vibrating now. */
  ringing: boolean;
  notSimulated: NotSimulated | null;
}

const SCREENS: Record<SessionState, string> = {
  idle: "timer_home", steeping: "steeping", paused: "steeping", steepDone: "steep_done", between: "between", done: "session_done",
};

/** petstate::of (lib/pet/src/PetState.h). */
export function petStateOf(session: SessionState, almost: boolean, asleep: boolean): GadgetPetState {
  switch (session) {
    case "steeping": return almost ? "almost_ready" : "brewing";
    case "steepDone": return "tea_ready";
    case "done": return "session_done";
    default: return asleep ? "sleeping" : "idle";
  }
}

function momentOf(s: GadgetState): Moment {
  switch (s.page === "picker" ? "idle" : s.session) {
    case "steeping": return s.almost ? "nearly" : "steeping";
    case "paused": return "steeping";
    case "steepDone": return "ready";
    case "done": return "allDone";
    default: return s.asleep ? "asleep" : "waiting";
  }
}

function headlineOf(s: GadgetState, moment: Moment, tea: string, pet: string): string {
  switch (moment) {
    case "waiting":
      if (s.page === "picker") return `${pet} is waiting while you choose a tea`;
      return s.session === "between" ? `${pet} is ready for the next steep of your ${tea}` : `${pet} is ready when you are`;
    case "steeping": return s.session === "paused" ? `${pet} has paused your ${tea}` : `${pet} is watching your ${tea}`;
    case "nearly": return `Your ${tea} is nearly ready`;
    case "ready": return `Your ${tea} is ready`;
    case "allDone": return `That was the last steep of your ${tea}`;
    case "asleep": return `${pet} has dozed off`;
  }
}

function pickerSlots(s: GadgetState, teas: readonly GadgetTea[]): Record<string, string> {
  const index = teaIndex(s.view, teas);
  const tea = teas[index]!;
  return {
    tea_name: tea.name, tea_temp: tempText(tea.tempC), tea_steeps: steepsText(tea.steeps.length),
    tea_index: positionText(index + 1, teas.length),
  };
}

function timerSlots(s: GadgetState, teas: readonly GadgetTea[], now: number): Record<string, string> {
  const { tea, steep } = currentTea(s, teas)!;
  return {
    tea_name: tea.name, tea_temp: tempText(tea.tempC), steep: steepText(steep, tea.steeps.length),
    time_left: clockText(remainingMs(s, teas, now)), next_time: clockText(tea.steeps[steep]! * 1000),
    status: s.session === "paused" ? "PAUSED" : "", mute: "",
  };
}

/** Null when there is no tea to run. `petName` is the pet's name from pet.yaml. */
export function gadgetView(s: GadgetState, teas: readonly GadgetTea[], now: number, petName: string): GadgetView | null {
  const current = currentTea(s, teas);
  if (!current) return null;
  const picker = s.page === "picker";
  const moment = momentOf(s);
  return {
    screen: picker ? "tea_picker" : SCREENS[s.session],
    slots: picker ? pickerSlots(s, teas) : timerSlots(s, teas, now),
    hints: gadgetHints(s),
    // Only the timer page moves the pet; the picker leaves it idling.
    petState: picker ? "idle" : petStateOf(s.session, s.almost, s.asleep),
    dimmed: s.asleep,
    moment,
    headline: headlineOf(s, moment, current.tea.name, petName),
    ringing: ringing(s, now),
    notSimulated: s.notSimulated?.what ?? null,
  };
}
