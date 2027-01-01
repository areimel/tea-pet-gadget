/** The words and small decisions around the virtual gadget: the moment strip, the key labels, the shade. */
import type { ScreenHints } from "@tea-pet/screen/types";
import type { JumpProblem, Moment, NotSimulated } from "../../shared/gadget";

const MOMENTS: readonly { moment: Moment; label: string }[] = [
  { moment: "waiting", label: "Waiting" },
  { moment: "steeping", label: "Steeping" },
  { moment: "nearly", label: "Nearly ready" },
  { moment: "ready", label: "Tea is ready" },
  { moment: "allDone", label: "All done" },
  { moment: "asleep", label: "Asleep" },
];

export interface MomentButton {
  moment: Moment;
  label: string;
  pressed: boolean;
  disabled: boolean;
  /** Why it is disabled. */
  title?: string;
}

export function momentStrip(current: Moment | null, canShow: (moment: Moment) => boolean): MomentButton[] {
  return MOMENTS.map(({ moment, label }) => {
    const disabled = !canShow(moment);
    const why = current !== null && moment === "nearly" ? "This tea has no steep long enough" : "There is no tea to show";
    return { moment, label, pressed: moment === current, disabled, title: disabled ? why : undefined };
  });
}

export const NOT_SIMULATED: Record<NotSimulated, string> = {
  startMenu: "On the gadget this opens the Start Menu. That is not part of this preview.",
  mute: "On the gadget this turns the sound off or on. That is not part of this preview.",
};

export const JUMP_PROBLEMS: Record<JumpProblem, string> = {
  noTea: "Finish filling in this tea to try it.",
  noLongSteep: "This tea has no steep long enough for that moment.",
  noSuchSteep: "This tea has no such steep.",
};

/** The accessible names of the two keys, from the words the screen shows beside them. */
export function keyLabels(hints: ScreenHints | null): { a: string; b: string; hold: string } {
  const word = (text: string | undefined): string => text?.toLowerCase() || "nothing right now";
  const line = hints?.notice.find((l) => l.startsWith("Hold B: "));
  const hold = word(line?.slice("Hold B: ".length));
  return {
    a: `Button A: ${word(hints?.a)}`,
    b: `Button B: ${word(hints?.b)}. Hold it, or press Shift+Enter, for: ${hold}`,
    hold: `Hold B: ${hold}`,
  };
}

/** How strong the shade over a dimmed screen is, from the two backlight levels. */
export const dimShade = (brightness: number, dimBrightness: number): number =>
  Math.min(1, Math.max(0, 1 - dimBrightness / brightness));
