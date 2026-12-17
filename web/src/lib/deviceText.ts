/** Text as the device writes it. Pure, so the page's script can use it too. */

/** "0:15", "1:30": whole seconds as the device's m:ss clock. */
export function formatSteep(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** "STEEP 2/6" for a 0-based index. */
export function steepLabel(index: number, count: number): string {
  return `STEEP ${index + 1}/${count}`;
}

/** The button hint the steeping screen shows in its `status` slot. */
export const STEEPING_STATUS = "A pause 2x skip";
