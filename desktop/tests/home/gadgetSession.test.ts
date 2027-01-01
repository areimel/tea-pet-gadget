import { describe, expect, it } from "vitest";
import { gadgetTeas, newGadget, show, type GadgetState, type GadgetTea } from "../../shared/gadget";
import { gadgetIndex, nextSession } from "../../renderer/home/gadgetSession";

const oolong: GadgetTea = { name: "Oolong", tempC: 95, steeps: [20, 30] };
const green: GadgetTea = { name: "Green", tempC: 80, steeps: [40] };
const teas = [oolong, green];
const choice = (list: readonly GadgetTea[], selected: number | null = 0) => ({ teas: list, selected });

function at(moment: "steeping" | "nearly" | "allDone", list = teas): GadgetState {
  const jump = show(newGadget(0), moment, list, 1000);
  if (!jump.ok) throw new Error(jump.problem);
  return jump.state;
}
const change = (s: GadgetState, after: readonly GadgetTea[], selected: number | null = 0) =>
  nextSession(s, choice(teas), choice(after, selected), 2000);

describe("the session when the teas change", () => {
  it("is the same object when nothing that matters changed", () => {
    const s = at("steeping");
    expect(change(s, [{ ...oolong, tempC: 90 }, green])).toBe(s);
  });
  it("starts over on a newly chosen tea", () => {
    const s = nextSession(at("steeping"), choice(teas, 0), choice(teas, 1), 2000);
    expect(s).toMatchObject({ tea: 1, session: "idle" });
  });
  it("follows its tea when it moves, if the chosen tea is the same", () => {
    const s = change(at("steeping"), [green, oolong], 1);
    expect(s).toMatchObject({ tea: 1, session: "steeping" });
  });
  it("starts over when its steep is gone", () => {
    const s = change(at("allDone"), [{ ...oolong, steeps: [20] }, green]);
    expect(s).toMatchObject({ tea: 0, session: "idle", steep: 0 });
  });
  it("starts over when its tea can no longer run", () => {
    expect(change(at("steeping"), [green], null)).toMatchObject({ tea: 0, session: "idle" });
  });
  it("forgets nearly-ready when that steep's time changed", () => {
    const s = change(at("nearly"), [{ ...oolong, steeps: [60, 30] }, green]);
    expect(s).toMatchObject({ session: "steeping", almost: false });
  });
});

describe("the chosen tea's place among the runnable ones", () => {
  const file = [
    { readable: true, name: "A", temp: 90, steeps: [10] },
    { readable: true, name: "", temp: 90, steeps: [10] },
    { readable: true, name: "C", temp: 90, steeps: [10] },
  ];
  const runnable = (list: readonly (typeof file)[number][]) => gadgetTeas(list);

  it("skips the teas the gadget cannot run", () => {
    expect(gadgetIndex(file, 2, runnable)).toBe(1);
  });
  it("is null for such a tea, or none", () => {
    expect(gadgetIndex(file, 1, runnable)).toBeNull();
    expect(gadgetIndex(file, 5, runnable)).toBeNull();
    expect(gadgetIndex(null, 0, runnable)).toBeNull();
  });
});
