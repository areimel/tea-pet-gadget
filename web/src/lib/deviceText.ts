/** Text as the device writes it. Pure, so the page's script can use it too. */

import { clockText, steepText } from "../../../packages/screen/src/timerText";

/** "0:15", "1:30": whole seconds as the device's m:ss clock. */
export const formatSteep = (seconds: number): string => clockText(seconds * 1000);

/** "STEEP 2/6" for a 0-based index. */
export const steepLabel = steepText;

/** What the running steeping screen says about the buttons: A's label (B has none) and the notice lines.
 *  Its status slot is empty while running; the firmware says PAUSED there only when paused. */
export const STEEPING_HINTS = { a: "PAUSE", b: "", notice: ["Double-Click A: Skip", "Hold B: End Session"] };
