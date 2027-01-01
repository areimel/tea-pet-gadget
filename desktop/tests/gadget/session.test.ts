import { describe, expect, it } from "vitest";
import {
  canShow, doubleA, downA, gadgetTeas, gadgetView, holdB, pressA, pressB, pressBoth, remainingMs, selectTea, show,
  tick, trySteep, type GadgetState, type Moment,
} from "../../shared/gadget";
import { clickA, start, T, teas } from "./helpers";

const view = (s: GadgetState, now = 0) => gadgetView(s, teas, now, "Sprout")!;
const jump = (moment: Moment, s = start()) => {
  const r = show(s, moment, teas, 0);
  if (!r.ok) throw new Error(r.problem);
  return r.state;
};
const running = () => clickA(start(), 0); // starts at doubleClickMs

describe("A: click and double click", () => {
  it("waits the double-click time before a single click", () => {
    const pending = pressA(start(), teas, 0);
    expect(tick(pending, teas, T.doubleClickMs - 1).session).toBe("idle");
    expect(tick(pending, teas, T.doubleClickMs).session).toBe("steeping");
  });
  it("takes two quick clicks as one double click and no single", () => {
    const s = pressA(pressA(running(), teas, 1000), teas, 1000 + T.doubleClickMs - 1);
    expect(s.session).toBe("steepDone");
    expect(tick(s, teas, 5000).session).toBe("steepDone");
  });
  it("takes two slow clicks as two singles", () => {
    const s = pressA(pressA(running(), teas, 1000), teas, 1000 + T.doubleClickMs);
    expect(s.session).toBe("paused");
    expect(tick(s, teas, 1000 + 2 * T.doubleClickMs).session).toBe("steeping");
  });
  it("awaits a second press that began in time", () => {
    let s = downA(pressA(running(), teas, 1000), teas, 1100);
    s = tick(s, teas, 1500);
    expect(s.session).toBe("steeping");
    expect(pressA(s, teas, 1500).session).toBe("steepDone");
  });
  it("does nothing for a long press, and drops the click before it", () => {
    const held = tick(downA(start(), teas, 0), teas, T.longPressMs);
    const released = pressA(held, teas, T.longPressMs + 50);
    expect(tick(released, teas, 5000).session).toBe("idle");
    const second = downA(pressA(start(), teas, 0), teas, 100);
    const s = tick(pressA(second, teas, 100 + T.longPressMs), teas, 5000);
    expect([s.session, s.pendingA]).toEqual(["idle", null]);
  });
});

describe("the session", () => {
  it("counts down, pauses and resumes where it stopped", () => {
    const from = T.doubleClickMs;
    let s = running();
    expect(view(s, from).slots).toMatchObject({ time_left: "0:20", steep: "STEEP 1/3", status: "" });
    s = clickA(s, from + 5000 - T.doubleClickMs);
    expect([s.session, remainingMs(s, teas, 99999), view(s).slots.status]).toEqual(["paused", 15000, "PAUSED"]);
    expect(view(s).petState).toBe("idle");
    s = clickA(s, 20000);
    expect(remainingMs(s, teas, 20000 + T.doubleClickMs + 1000)).toBe(14000);
  });
  it("is nearly ready in the last ten seconds, then ready", () => {
    const from = T.doubleClickMs;
    expect(view(tick(running(), teas, from + 9999)).moment).toBe("steeping");
    const nearly = tick(running(), teas, from + 10000);
    expect(view(nearly)).toMatchObject({ moment: "nearly", petState: "almost_ready" });
    const ready = tick(nearly, teas, from + 20000);
    expect(view(ready, from + 20000)).toMatchObject({ screen: "steep_done", moment: "ready", petState: "tea_ready", ringing: true });
  });
  it("never is nearly ready in a steep of ten seconds or less", () => {
    const r = trySteep(start(), 1, teas, 0);
    if (!r.ok) throw new Error(r.problem);
    expect(tick(r.state, teas, 7999).almost).toBe(false);
  });
  it("walks through the steeps to all done and back home", () => {
    let s = running();
    const seen: string[] = [];
    for (let now = 1000; seen.at(-1) !== "timer_home"; now += 1000) {
      s = s.session === "steeping" ? doubleA(s, teas, now) : clickA(s, now);
      seen.push(view(s).screen);
    }
    expect(seen).toEqual(["steep_done", "between", "steeping", "steep_done", "between", "steeping", "steep_done",
      "session_done", "timer_home"]);
    expect([s.steep, s.tea]).toEqual([0, 0]);
  });
  it("shows the next steep between steeps", () => {
    const s = clickA(jump("ready"), 100);
    expect(view(s).slots).toMatchObject({ steep: "STEEP 2/3", next_time: "0:08" });
    expect(view(s).headline).toBe("Sprout is ready for the next steep of your Oolong");
  });
  it("ignores B mid-session, and ends the session on hold B", () => {
    for (const moment of ["steeping", "ready", "allDone"] as const) {
      const s = jump(moment);
      expect(view(pressB(s, teas, 100)).screen).toBe(view(s).screen);
      expect(holdB(s, teas, 100)).toMatchObject({ session: "idle", steep: 0, notSimulated: null });
    }
  });
});

describe("the tea picker", () => {
  it("browses with B, wrapping, and picks with A", () => {
    let s = pressB(start(), teas, 0);
    expect(view(s)).toMatchObject({ screen: "tea_picker", slots: { tea_name: "Oolong", tea_index: "1/2", tea_steeps: "3 STEEPS" } });
    s = pressB(pressB(pressB(s, teas, 1), teas, 2), teas, 3);
    expect(view(s).slots.tea_name).toBe("Quick");
    s = clickA(s, 10);
    expect(view(s)).toMatchObject({ screen: "timer_home", slots: { tea_name: "Quick" } });
  });
  it("goes back without changing the tea on hold B, and ignores a double click", () => {
    const s = pressB(pressB(start(), teas, 0), teas, 1);
    expect(doubleA(s, teas, 2)).toMatchObject({ page: "picker", view: 1 });
    expect(holdB(s, teas, 2)).toMatchObject({ page: "timer", tea: 0 });
  });
});

describe("what is not simulated", () => {
  it("names the Start Menu and mute", () => {
    expect(view(holdB(start(), teas, 0)).notSimulated).toBe("startMenu");
    expect(view(doubleA(start(), teas, 0)).notSimulated).toBe("mute");
    expect(view(pressB(doubleA(start(), teas, 0), teas, 1)).notSimulated).toBeNull();
  });
  it("ends the session on A+B, dropping a pending click", () => {
    const s = pressBoth(pressA(jump("steeping"), teas, 10), teas, 20);
    expect(s).toMatchObject({ session: "idle", pendingA: null, notSimulated: { what: "startMenu", at: 20 } });
  });
});

describe("idle", () => {
  it("dims and sleeps after the timeout, and the waking click does nothing else", () => {
    expect(tick(start(), teas, T.idleTimeoutMs - 1).asleep).toBe(false);
    const asleep = tick(start(), teas, T.idleTimeoutMs);
    expect(view(asleep)).toMatchObject({ dimmed: true, moment: "asleep", petState: "sleeping" });
    expect(clickA(asleep, T.idleTimeoutMs + 5)).toMatchObject({ asleep: false, session: "idle" });
    expect(pressB(asleep, teas, T.idleTimeoutMs + 5)).toMatchObject({ asleep: false, page: "timer" });
  });
  it("never sleeps while a steep is paused", () => {
    const paused = clickA(jump("steeping"), 100);
    expect(tick(paused, teas, 10 * T.idleTimeoutMs).asleep).toBe(false);
  });
  it("waits for the alert to finish, and keeps the ready pet when it dims", () => {
    const end = (T.alertPlays - 1) * T.alertRepeatMs + 1500;
    const s = jump("ready");
    expect(view(s, end - 1).ringing).toBe(true);
    expect(view(s, end).ringing).toBe(false);
    expect(tick(s, teas, end + T.idleTimeoutMs - 1).asleep).toBe(false);
    expect(view(tick(s, teas, end + T.idleTimeoutMs))).toMatchObject({ dimmed: true, moment: "ready", petState: "tea_ready" });
  });
  it("returns the same state when nothing changed", () => {
    const s = jump("steeping");
    expect(tick(s, teas, 5)).toBe(s);
  });
});

describe("jumps and teas", () => {
  it("reaches every moment", () => {
    for (const moment of ["waiting", "steeping", "nearly", "ready", "allDone", "asleep"] as const) {
      expect(view(tick(jump(moment), teas, 1)).moment).toBe(moment);
    }
  });
  it("says when a tea has no steep long enough to be nearly ready", () => {
    const s = selectTea(start(), 1, teas, 0);
    expect(canShow("nearly", teas[1])).toBe(false);
    expect(canShow("ready", teas[1])).toBe(true);
    expect(show(s, "nearly", teas, 0)).toEqual({ ok: false, problem: "noLongSteep" });
    expect(trySteep(s, 2, teas, 0)).toEqual({ ok: false, problem: "noSuchSteep" });
  });
  it("has no view without a tea", () => {
    expect(gadgetView(start(), [], 0, "Sprout")).toBeNull();
    expect(show(start(), "waiting", [], 0)).toEqual({ ok: false, problem: "noTea" });
  });
  it("leaves out half-typed teas", () => {
    const tea = { readable: true, name: "A", temp: 90 as unknown, steeps: [10] as unknown[] | null };
    expect(gadgetTeas([tea, { ...tea, temp: "" }, { ...tea, steeps: [] }, { ...tea, steeps: [null] }]))
      .toEqual([{ name: "A", tempC: 90, steeps: [10] }]);
    expect(gadgetTeas(null)).toEqual([]);
  });
});
