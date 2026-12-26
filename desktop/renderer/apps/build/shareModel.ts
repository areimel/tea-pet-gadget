/** The words of sharing content as a file. Pure. */
import type { ContentId, ContentItem } from "../../../shared/ipc/content";
import { itemLabel } from "../../content/itemRoute";

/** What arrived, by name. `items` is content:list after the import. */
export function loadedText(ids: readonly ContentId[], items: readonly ContentItem[]): string {
  if (ids.length === 0) return "That file holds no teas, pets or themes, so nothing changed.";
  const names = ids.map((id) => itemLabel(id, items.find((i) => i.id === id)?.name));
  return `Loaded ${names.join(", ")}. Each editor shows the new content when you open it.`;
}
