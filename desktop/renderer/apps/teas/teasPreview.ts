/** What the preview shows for one tea. Screen and slot names are only used when the contract lists them. */
import { clockText, positionText, steepsText, steepText, tempText } from "../../../../packages/screen/src";
import type { Contract } from "../../../shared/ipc/content";
import type { Tea } from "../../../shared/edits/teas";

/** The theme's one-tea-per-view screen. */
const SCREEN = "tea_picker";

export interface TeaPreviewData { screen: string; slots: Record<string, string> }

/** The slots this tea fills, written as the device writes them. */
function ownSlots(tea: Tea, index: number, count: number): Record<string, string> {
  const own: Record<string, string> = {
    tea_name: tea.name,
    tea_temp: typeof tea.temp === "number" ? tempText(tea.temp) : "",
    tea_index: positionText(index + 1, count),
  };
  if (!tea.steeps) return own;
  own.tea_steeps = steepsText(tea.steeps.length);
  const first = tea.steeps[0];
  if (typeof first !== "number" || !Number.isInteger(first) || first < 0) return own;
  const time = clockText(first * 1000);
  return { ...own, steep: steepText(0, tea.steeps.length), time_left: time, next_time: time };
}

/** `index` of `count` is the tea's place in the list. Slots it cannot fill keep the contract's example. */
export function teaPreview(contract: Contract | null, tea: Tea | undefined, index: number, count: number): TeaPreviewData | null {
  if (!contract || !tea?.readable || !contract.screens.includes(SCREEN)) return null;
  if (!["tea_name", "tea_temp"].every((slot) => contract.slots.includes(slot))) return null;
  const own = Object.entries(ownSlots(tea, index, count)).filter(([slot]) => contract.slots.includes(slot));
  return { screen: SCREEN, slots: { ...contract.slotExamples, ...Object.fromEntries(own) } };
}
