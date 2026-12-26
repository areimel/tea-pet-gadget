/** Choosing among the pets or themes. Pure. */
import { type ContentId, type ContentItem } from "../../shared/ipc/content";

export type ItemKind = "pet" | "theme";

export const itemsOfKind = (items: readonly ContentItem[], kind: ItemKind): ContentItem[] =>
  items.filter((i) => i.id.startsWith(`${kind}:`));

/** The chosen item while it exists, else the one in use, else the first. */
export function selectedItem(items: readonly ContentItem[], chosen: ContentId | null): ContentItem | null {
  return items.find((i) => i.id === chosen) ?? items.find((i) => i.active) ?? items[0] ?? null;
}
