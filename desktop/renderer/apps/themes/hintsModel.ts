/** Sample words for the two button labels and the notice in the preview. */
import type { ScreenHints } from "../../../../packages/screen/src";
import type { Contract } from "../../../shared/ipc/content";

type Limits = Pick<Contract, "maxLabelChars" | "maxNoticeChars" | "noticeLines">;

const FILLER = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

export const filler = (length: number): string => FILLER.repeat(Math.ceil(length / FILLER.length)).slice(0, length);

export const SHORT_HINTS: ScreenHints = { a: "Start", b: "Next", notice: ["Hold B: Go Back", "A+B: Main Menu"] };

/** The longest words the firmware may show, or short ones while the contract is unknown. */
export function previewHints(contract: Limits | null, longest: boolean): ScreenHints {
  if (!longest || !contract) return SHORT_HINTS;
  return {
    a: filler(contract.maxLabelChars),
    b: filler(contract.maxLabelChars),
    notice: Array.from({ length: contract.noticeLines }, () => filler(contract.maxNoticeChars)),
  };
}
