/** Text as the device writes it. Pure, so the page's script can use it too. */

/** "0:15", "1:30": whole seconds as the device's m:ss clock. */
export function formatSteep(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** "STEEP 2/6" for a 0-based index. */
export function steepLabel(index: number, count: number): string {
  return `STEEP ${index + 1}/${count}`;
}

/** What the running steeping screen says about the buttons: A's label (B has none) and the notice lines.
 *  Its status slot is empty while running; the firmware says PAUSED there only when paused. */
export const STEEPING_HINTS = { a: "PAUSE", b: "", notice: ["Double-Click A: Skip", "Hold B: End Session"] };
