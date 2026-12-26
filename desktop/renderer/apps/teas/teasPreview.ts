/** What the preview shows for one tea. Screen and slot names are only used when the contract lists them. */
import type { Contract } from "../../../shared/ipc/content";
import { inputText } from "../../content/values";
import type { Tea } from "./teasModel";

/** The theme's one-tea-per-view screen. */
const SCREEN = "tea_picker";

export interface TeaPreviewData { screen: string; slots: Record<string, string> }

/**
 * Name and temperature come from the tea, written as the device writes them. The other slots (position
 * and steep count) are the contract's examples: the firmware's text formats are not copied here.
 */
export function teaPreview(contract: Contract | null, tea: Tea | undefined): TeaPreviewData | null {
  if (!contract || !tea?.readable || !contract.screens.includes(SCREEN)) return null;
  const temp = inputText(tea.temp);
  const own: Record<string, string> = { tea_name: tea.name, tea_temp: temp === "" ? "" : `${temp}C` };
  if (!Object.keys(own).every((slot) => contract.slots.includes(slot))) return null;
  return { screen: SCREEN, slots: { ...contract.slotExamples, ...own } };
}
