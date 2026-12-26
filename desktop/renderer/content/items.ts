/** Choosing among the pets or themes. Pure. */
import { isContentSlug, type ContentId, type ContentItem } from "../../shared/ipc/content";

export type ItemKind = "pet" | "theme";

export const itemsOfKind = (items: readonly ContentItem[], kind: ItemKind): ContentItem[] =>
  items.filter((i) => i.id.startsWith(`${kind}:`));

/** The chosen item while it exists, else the one in use, else the first. */
export function selectedItem(items: readonly ContentItem[], chosen: ContentId | null): ContentItem | null {
  return items.find((i) => i.id === chosen) ?? items.find((i) => i.active) ?? items[0] ?? null;
}

/** A folder name made from what was typed; "" when nothing usable is left. */
export function slugFrom(name: string): string {
  let slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^[^a-z]+/, "");
  const fits: (s: string) => boolean = isContentSlug; // not as a type guard: that narrows to never
  while (slug && !fits(slug)) slug = slug.slice(0, -1);
  return slug.replace(/_+$/, "");
}
