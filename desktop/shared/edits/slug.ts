/** Folder names for new pets and themes. Pure. */
import { isContentSlug } from "../ipc/content";

/** A folder name made from what was typed; "" when nothing usable is left. */
export function slugFrom(name: string): string {
  let slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^[^a-z]+/, "");
  const fits: (s: string) => boolean = isContentSlug; // not as a type guard: that narrows to never
  while (slug && !fits(slug)) slug = slug.slice(0, -1);
  return slug.replace(/_+$/, "");
}
