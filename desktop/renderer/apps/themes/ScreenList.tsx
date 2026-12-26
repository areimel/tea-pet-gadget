import { List, ListRow } from "../../components/common/List";
import { StatusDot } from "../../components/common/StatusDot";
import type { ContentDocApi } from "../../content";
import { problemsUnder, screenIds, screenName } from "../../../shared/edits/themes";

/** The screen list's extra entry for the `layout` block. Screen ids are identifiers, so no clash. */
export const LAYOUT_ENTRY = "@layout";

export function ScreenList({ doc, chosen, onChoose }: { doc: ContentDocApi; chosen: string; onChoose(id: string): void }) {
  const entries = [...screenIds(doc.value).map((id) => ({ id, name: screenName(id), path: ["screens", id] })),
    { id: LAYOUT_ENTRY, name: "Buttons and notice", path: ["layout"] }];
  return (
    <List label="Screens">
      {entries.map((entry) => (
        <ListRow key={entry.id} title={entry.name} selected={entry.id === chosen} onSelect={() => onChoose(entry.id)}
          meta={problemsUnder(doc.validation, doc.contentId, entry.path).length > 0
            ? <StatusDot tone="danger" hideLabel>Has a problem</StatusDot> : undefined} />
      ))}
    </List>
  );
}
