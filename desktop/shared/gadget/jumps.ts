/** Shortcuts the app offers and the device has no button for: go straight to a moment, steep or tea. */
import { ALMOST_READY_MS, currentTea, newGadget, teaIndex, type GadgetState } from "./state";
import type { GadgetTea } from "./teas";
import type { Moment } from "./view";

export type JumpProblem = "noTea" | "noLongSteep" | "noSuchSteep";
export type Jump = { ok: true; state: GadgetState } | { ok: false; problem: JumpProblem };

type Teas = readonly GadgetTea[];

const done = (state: GadgetState): Jump => ({ ok: true, state });
const fail = (problem: JumpProblem): Jump => ({ ok: false, problem });
const fresh = (s: GadgetState, teas: Teas, now: number): GadgetState => newGadget(now, teaIndex(s.tea, teas));

/** Only a steep longer than the nearly-ready time ever shows that moment. */
const hasNearly = (seconds: number): boolean => seconds * 1000 > ALMOST_READY_MS;

/** Whether `show` can reach the moment with this tea. */
export const canShow = (moment: Moment, tea: GadgetTea | undefined): boolean =>
  tea !== undefined && (moment !== "nearly" || tea.steeps.some(hasNearly));

/** A representative state of a moment, with the selected tea and, mid-session, its steep. */
export function show(s: GadgetState, moment: Moment, teas: Teas, at: number): Jump {
  const now = Math.floor(at);
  const current = currentTea(s, teas);
  if (!current) return fail("noTea");
  const { tea, steep } = current;
  const base = { ...fresh(s, teas, now), steep: s.session === "idle" ? 0 : steep };
  switch (moment) {
    case "waiting": return done({ ...base, steep: 0 });
    case "asleep": return done({ ...base, steep: 0, asleep: true });
    case "steeping": return done({ ...base, session: "steeping", runFrom: now });
    case "nearly": {
      const index = hasNearly(tea.steeps[base.steep]!) ? base.steep : tea.steeps.findIndex(hasNearly);
      if (index < 0) return fail("noLongSteep");
      const runFrom = now - (tea.steeps[index]! * 1000 - ALMOST_READY_MS);
      return done({ ...base, steep: index, session: "steeping", almost: true, runFrom });
    }
    case "ready": return done({ ...base, session: "steepDone", alertAt: now });
    case "allDone": return done({ ...base, steep: tea.steeps.length - 1, session: "done" });
  }
}

/** Starts a given steep (0-based) of the selected tea. */
export function trySteep(s: GadgetState, steepIndex: number, teas: Teas, at: number): Jump {
  const now = Math.floor(at);
  const current = currentTea(s, teas);
  if (!current) return fail("noTea");
  if (current.tea.steeps[steepIndex] === undefined) return fail("noSuchSteep");
  return done({ ...fresh(s, teas, now), steep: steepIndex, session: "steeping", runFrom: now });
}

/** The home screen with another tea selected; ends any session. */
export function selectTea(s: GadgetState, index: number, teas: Teas, now: number): GadgetState {
  return fresh({ ...s, tea: index }, teas, Math.floor(now));
}
