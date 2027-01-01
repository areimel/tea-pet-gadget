/**
 * The words by the buttons: each page's hints() (src/screens/), the words App::hints() adds, and the
 * notice lines of lib/ui/src/ButtonHints.h. The tests read all of these from the C++.
 */
import type { ScreenHints } from "@tea-pet/screen/types";
import type { GadgetState } from "./state";

/** contract.noticeLines and contract.maxNoticeChars. */
export const NOTICE_LINES = 2;
export const NOTICE_CHARS = 25;

interface Words { a: string; b: string; twice?: string; hold?: string }

function words(s: GadgetState): Words {
  if (s.page === "picker") return { a: "PICK", b: "NEXT" };
  const hold = "End Session";
  switch (s.session) {
    case "idle": return { a: "START", b: "TEAS", twice: "Mute" };
    case "steeping": return { a: "PAUSE", b: "", twice: "Skip", hold };
    case "paused": return { a: "RESUME", b: "", twice: "Skip", hold };
    case "between": return { a: "START", b: "", hold };
    case "steepDone":
    case "done": return { a: "OK", b: "", hold };
  }
}

export function gadgetHints(s: GadgetState): ScreenHints {
  const { a, b, twice, hold = "Go Back" } = words(s);
  const lines = [twice && `Double-Click A: ${twice}`, `Hold B: ${hold}`, "A+B: Main Menu"]
    .filter((line): line is string => Boolean(line));
  return { a, b, notice: lines.slice(0, NOTICE_LINES).map((line) => line.slice(0, NOTICE_CHARS)) };
}
