/** What a number box shows while it is typed in. Field values are read and written in shared/edits. */
import { inputText } from "../../shared/edits/values";

/** A number box keeps what was typed ("1.") while the document still holds what that typing stored. */
export interface Draft { typed: string; stored: unknown }

export const shownNumber = (draft: Draft | null, value: unknown): string =>
  draft && Object.is(draft.stored, value) ? draft.typed : inputText(value);
