/** A steep time as the stepper shows and stores it: minutes:seconds on screen, seconds in the file. */
import { formatSeconds } from "../../../shared/edits/teas";
import { inputText, typedNumber } from "../../../shared/edits/values";

const CLOCK = /^\s*(\d+):(\d{2})\s*$/;

/** What typing `text` writes: "1:30" and "90" both store 90. Anything else is kept for the checker. */
export function steepStored(text: string): number | string {
  const clock = CLOCK.exec(text);
  return clock ? Number(clock[1]) * 60 + Number(clock[2]) : typedNumber(text);
}

/** A stored value as text: "1:30", or what the file holds when that is not a whole number of seconds. */
export const steepText = (value: unknown): string => formatSeconds(value) || inputText(value);

/** The number the buttons step from, or null. */
export function steepNumber(text: string): number | null {
  const stored = steepStored(text);
  return typeof stored === "number" ? stored : null;
}

/** One bar of SteepBars for a stored value. */
export const steepBar = (value: unknown, error: boolean) =>
  ({ label: steepText(value), seconds: typeof value === "number" ? value : null, error });
