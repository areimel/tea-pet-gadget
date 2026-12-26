/** Where each content item is edited, and what to call it. Pure. */
import type { ContentId } from "../../shared/ipc/content";

export type SectionId = "teas" | "pets" | "themes";
export const SECTION_NAMES: Record<SectionId, string> = { teas: "Teas", pets: "Pets", themes: "Themes" };

const slugOfId = (id: ContentId): string => id.slice(id.indexOf(":") + 1);

/** The section and record that open `id`; null for what the app has no editor for. */
export function itemRoute(id: ContentId): { appId: SectionId; recordId: string | null } | null {
  if (id === "teas") return { appId: "teas", recordId: null };
  if (id === "title") return null;
  return { appId: id.startsWith("pet:") ? "pets" : "themes", recordId: slugOfId(id) };
}

/** "Teas", "Title cards", "Pet: Mochi", "Theme: Sprout". Without a name, the folder name. */
export function itemLabel(id: ContentId, name?: string): string {
  if (id === "teas") return "Teas";
  if (id === "title") return "Title cards";
  return `${id.startsWith("pet:") ? "Pet" : "Theme"}: ${name ?? slugOfId(id)}`;
}
