// What closing the window or quitting must ask first. Two kinds share main's one guard: the open screen's
// (unsaved work, dropped when the screen is left) and a hold that lasts whatever screen is open. Pure but for `send`.
import { fire } from "./ipcSafe";
import type { ConfirmOptions } from "./ShellContext";

export interface Hold { title: string; message: string; confirmLabel: string }

/** The questions to ask, in order; all must be answered yes. None means close. */
export function closeQuestions(unsaved: string | null, hold: Hold | null): ConfirmOptions[] {
  const questions: ConfirmOptions[] = [];
  if (hold) questions.push({ title: hold.title, body: hold.message, confirmLabel: hold.confirmLabel, cancelLabel: "Keep open", danger: true });
  if (unsaved) questions.push({ title: "Close with unsaved changes?", body: unsaved, confirmLabel: "Close anyway", cancelLabel: "Keep open", danger: true });
  return questions;
}

export async function askToClose(questions: readonly ConfirmOptions[], confirm: (o: ConfirmOptions) => Promise<boolean>): Promise<boolean> {
  for (const question of questions) if (!(await confirm(question))) return false;
  return true;
}

/** Saves what is on screen; true when nothing is left to lose. */
export type Settle = () => Promise<boolean>;

/** The guard's words, or null when there is nothing to ask about after all. */
async function stillUnsaved(message: string | null, settle: Settle | undefined): Promise<string | null> {
  return message && settle && await settle().catch(() => false) ? null : message;
}

/** Leaving a screen that set a guard: true to go. */
export async function askToLeave(
  message: string, settle: Settle | undefined, confirm: (o: ConfirmOptions) => Promise<boolean>,
): Promise<boolean> {
  const left = await stillUnsaved(message, settle);
  if (!left) return true;
  return confirm({ title: "Leave this screen?", body: left, confirmLabel: "Leave screen", cancelLabel: "Stay here", danger: true });
}

export function createCloseGuard(send: (message: string | null) => void) {
  let unsaved: string | null = null;
  let save: Settle | undefined;
  let hold: Hold | null = null;
  const tell = (): void => send(hold?.message ?? unsaved);      // main only needs to know whether to ask
  return {
    setSheet(message: string | null, settle?: Settle): void { unsaved = message; save = settle; tell(); },
    setHold(next: Hold | null): void { hold = next; tell(); },
    questions: (): ConfirmOptions[] => closeQuestions(unsaved, hold),
    /** The questions for a close that is happening now: a screen that can save does so first. */
    async closing(): Promise<ConfirmOptions[]> {
      const left = await stillUnsaved(unsaved, save);
      return closeQuestions(left, hold);
    },
  };
}

export const closeGuard = createCloseGuard((message) => {
  fire(() => window.app.invoke("window:set-guard", message), "Setting the close guard");
});
