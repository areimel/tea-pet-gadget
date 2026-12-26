// What closing the window or quitting must ask first. Two kinds share main's one guard: the open sheet's
// (unsaved work, dropped when the sheet is left) and a hold that lasts whatever sheet is open. Pure but for `send`.
import { fire } from "./ipcSafe";
import type { ConfirmOptions } from "./ShellContext";

export interface Hold { title: string; message: string; confirmLabel: string }

/** The questions to ask, in order; all must be answered yes. None means close. */
export function closeQuestions(sheet: string | null, hold: Hold | null): ConfirmOptions[] {
  const questions: ConfirmOptions[] = [];
  if (hold) questions.push({ title: hold.title, body: hold.message, confirmLabel: hold.confirmLabel, cancelLabel: "Keep open", danger: true });
  if (sheet) questions.push({ title: "Close with unsaved changes?", body: sheet, confirmLabel: "Close anyway", cancelLabel: "Keep open", danger: true });
  return questions;
}

export async function askToClose(questions: readonly ConfirmOptions[], confirm: (o: ConfirmOptions) => Promise<boolean>): Promise<boolean> {
  for (const question of questions) if (!(await confirm(question))) return false;
  return true;
}

export function createCloseGuard(send: (message: string | null) => void) {
  let sheet: string | null = null;
  let hold: Hold | null = null;
  const tell = (): void => send(hold?.message ?? sheet);      // main only needs to know whether to ask
  return {
    setSheet(message: string | null): void { sheet = message; tell(); },
    setHold(next: Hold | null): void { hold = next; tell(); },
    questions: (): ConfirmOptions[] => closeQuestions(sheet, hold),
  };
}

export const closeGuard = createCloseGuard((message) => {
  fire(() => window.app.invoke("window:set-guard", message), "Setting the close guard");
});
