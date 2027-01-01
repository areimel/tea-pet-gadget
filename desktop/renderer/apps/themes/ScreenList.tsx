import { StatusDot } from "../../components/common/StatusDot";
import type { ContentDocApi } from "../../content";
import { cn } from "../../utils/cn";
import { problemsUnder, screenIds, screenName } from "../../../shared/edits/themes";

/** The screen list's extra entry for the `layout` block. Screen ids are identifiers, so no clash. */
export const LAYOUT_ENTRY = "@layout";

/** One tile per screen. It scrolls after a few rows, so the preview stays in sight. */
export function ScreenList({ doc, chosen, onChoose }: { doc: ContentDocApi; chosen: string; onChoose(id: string): void }) {
  const entries = [...screenIds(doc.value).map((id) => ({ id, name: screenName(id), path: ["screens", id] })),
    { id: LAYOUT_ENTRY, name: "Buttons and notice", path: ["layout"] }];
  return (
    <ul className="m-0 grid max-h-36 flex-none list-none grid-cols-[repeat(auto-fill,minmax(112px,1fr))] gap-1.5 overflow-y-auto p-0"
      aria-label="Screens">
      {entries.map((entry) => (
        <li key={entry.id} className="grid">
          <button type="button" aria-current={entry.id === chosen || undefined} onClick={() => onChoose(entry.id)}
            className={cn("flex min-h-control-sm min-w-0 items-center justify-center gap-1.5 px-2 py-1 text-sm leading-tight font-bold focus-visible:-outline-offset-3",
              entry.id === chosen ? "bg-amber-selected inset-ring-3 inset-ring-bark" : "bg-cream inset-ring-2 inset-ring-sand hover:bg-tile-hover")}>
            <span className="min-w-0 wrap-anywhere">{entry.name}</span>
            {problemsUnder(doc.validation, doc.contentId, entry.path).length > 0 && <StatusDot tone="danger" hideLabel>Has a problem</StatusDot>}
          </button>
        </li>
      ))}
    </ul>
  );
}
