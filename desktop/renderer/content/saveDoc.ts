/** The save conversation, with its outside world passed in so it can be tested. */
import type { ContentDoc, ImageWrite } from "../../shared/ipc/content";
import type { ConfirmOptions } from "../shell/ShellContext";
import { errorMessage } from "../utils/errorMessage";
import type { Snapshot } from "./docState";

export interface SaveIo {
  write(text: string, revision: string, images: ImageWrite[]): Promise<ContentDoc>;
  read(): Promise<ContentDoc>;
  confirm(options: ConfirmOptions): Promise<boolean>;
}

export type SaveOutcome =
  | { kind: "saved"; doc: ContentDoc }
  /** The owner chose the newer file over their changes. */
  | { kind: "reload"; doc: ContentDoc }
  | { kind: "cancelled" }
  | { kind: "failed"; message: string };

export const imageWrites = (images: Snapshot["images"]): ImageWrite[] =>
  Object.entries(images).map(([name, image]) => ({ name, data: image.data }));

/**
 * Writes `sent`. A refused write counts as "changed elsewhere" when the stored revision has moved
 * (no error text is matched). Both questions default to doing nothing: Escape never loses work.
 */
export async function saveContent(io: SaveIo, sent: Snapshot, revision: string): Promise<SaveOutcome> {
  const images = imageWrites(sent.images);
  try {
    return { kind: "saved", doc: await io.write(sent.text, revision, images) };
  } catch (failure) {
    try {
      const current = await io.read();
      if (current.revision === revision) return { kind: "failed", message: errorMessage(failure) };
      const overwrite = await io.confirm({
        title: "This file changed elsewhere",
        body: "It was changed since you opened it. Save your version over the newer one?",
        confirmLabel: "Save mine", cancelLabel: "Not now", danger: true,
      });
      if (overwrite) return { kind: "saved", doc: await io.write(sent.text, current.revision, images) };
      const reload = await io.confirm({
        title: "Load the newer file?",
        body: "Your unsaved changes will be lost.",
        confirmLabel: "Load newer file", cancelLabel: "Keep my changes", danger: true,
      });
      return reload ? { kind: "reload", doc: current } : { kind: "cancelled" };
    } catch (second) {
      return { kind: "failed", message: errorMessage(second) };
    }
  }
}
