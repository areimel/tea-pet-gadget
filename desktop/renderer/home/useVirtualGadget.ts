/** Owns the virtual gadget's state and its clock, and turns the two drawn keys into the model's events. */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";
import {
  canShow, downA, gadgetView, holdB, newGadget, pressA, pressB, show, tick, trySteep,
  type GadgetState, type GadgetTea, type Jump, type JumpProblem, type Moment,
} from "../../shared/gadget";
import { releaseB, type BPress } from "./gadgetPress";
import { nextSession, type GadgetTeaChoice } from "./gadgetSession";

interface Frame { s: GadgetState; now: number; problem: JumpProblem | null }

/** How often the countdown is redrawn while nothing else happens. */
const REDRAW_MS = 100;

const noRepeat = (e: KeyboardEvent): void => { if (e.repeat) e.preventDefault(); };
const noMenu = (e: MouseEvent): void => e.preventDefault();

export function useVirtualGadget(teas: readonly GadgetTea[], selectedTea: number | null, petName: string) {
  const [frame, setFrame] = useState<Frame>(() => {
    const now = performance.now();
    return { s: newGadget(now, selectedTea ?? 0), now, problem: null };
  });

  /** A gesture or a jump. The time is read once, so the update stays pure. */
  const act = (step: (s: GadgetState, now: number) => GadgetState) => {
    const now = performance.now();
    setFrame((f) => ({ s: step(f.s, now), now, problem: null }));
  };
  const jump = (to: (s: GadgetState, now: number) => Jump) => {
    const now = performance.now();
    setFrame((f) => {
      const result = to(f.s, now);
      return result.ok ? { s: result.state, now, problem: null } : { ...f, now, problem: result.problem };
    });
  };

  const before = useRef<GadgetTeaChoice>({ teas, selected: selectedTea });
  useEffect(() => {
    const was = before.current;
    const is = { teas, selected: selectedTea };
    before.current = is;
    const now = performance.now();
    setFrame((f) => {
      const s = nextSession(f.s, was, is, now);
      return s === f.s ? f : { s, now, problem: null };
    });
  }, [teas, selectedTea]);

  // Animation frames stop by themselves while the page is hidden; the first one after catches the session up.
  useEffect(() => {
    let request = 0;
    const step = () => {
      request = requestAnimationFrame(step);
      const now = performance.now();
      setFrame((f) => {
        const s = tick(f.s, teas, now);
        return s === f.s && now - f.now < REDRAW_MS ? f : { ...f, s, now };
      });
    };
    request = requestAnimationFrame(step);
    return () => cancelAnimationFrame(request);
  }, [teas]);

  const bPress = useRef<BPress | null>(null);
  const holdTimer = useRef(0);
  const dropB = () => {
    window.clearTimeout(holdTimer.current);
    bPress.current = null;
  };
  useEffect(() => () => window.clearTimeout(holdTimer.current), []);
  const hold = () => act((s, now) => holdB(s, teas, now));
  const press = () => act((s, now) => pressB(s, teas, now));

  // A release counts only for a press that began on the key.
  const aDown = useRef(false);
  // Pointers use down and up; a click with no pointer behind it (detail 0) is the keyboard or a screen reader.
  const keyA = {
    onPointerDown: (e: PointerEvent) => {
      if (e.button !== 0) return;
      aDown.current = true;
      act((s, now) => downA(s, teas, now));
    },
    onPointerUp: (e: PointerEvent) => {
      if (e.button !== 0 || !aDown.current) return;
      aDown.current = false;
      act((s, now) => pressA(s, teas, now));
    },
    onPointerLeave: () => { aDown.current = false; },
    onPointerCancel: () => { aDown.current = false; },
    onClick: (e: MouseEvent) => { if (e.detail === 0) act((s, now) => pressA(downA(s, teas, now), teas, now)); },
    onKeyDown: noRepeat,
    onContextMenu: noMenu,
  };
  const keyB = {
    onPointerDown: (e: PointerEvent) => {
      if (e.button !== 0) return;
      dropB();
      const down = { downAt: performance.now(), held: false };
      bPress.current = down;
      holdTimer.current = window.setTimeout(() => { down.held = true; hold(); }, __PROJECT__.timing.longPressMs);
    },
    onPointerUp: () => {
      const release = releaseB(bPress.current, performance.now(), __PROJECT__.timing.longPressMs);
      dropB();
      if (release === "press") press();
      else if (release === "hold") hold();
    },
    onPointerLeave: dropB,
    onPointerCancel: dropB,
    onClick: (e: MouseEvent) => { if (e.detail === 0) press(); },
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === "Enter" && e.shiftKey) {
        e.preventDefault();
        if (!e.repeat) hold();
      } else noRepeat(e);
    },
    onContextMenu: noMenu,
  };

  const view = useMemo(() => gadgetView(frame.s, teas, frame.now, petName), [frame, teas, petName]);
  const current = teas[frame.s.tea] ?? teas[0];

  return {
    view,
    keyA,
    keyB,
    holdB: hold,
    show: (moment: Moment) => jump((s, now) => show(s, moment, teas, now)),
    canShow: (moment: Moment) => canShow(moment, current),
    /** A steep of the chosen tea, even when the gadget's own buttons have picked another. */
    trySteep: (index: number) => jump((s, now) => (selectedTea === null
      ? { ok: false, problem: "noTea" }
      : trySteep({ ...s, tea: selectedTea }, index, teas, now))),
    problem: frame.problem,
  };
}

export type VirtualGadgetApi = ReturnType<typeof useVirtualGadget>;
