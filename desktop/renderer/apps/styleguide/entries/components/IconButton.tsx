import { IconButton } from "../../../../components/common/IconButton";
import { Live } from "../../Live";
import type { CatalogueEntry } from "../../types";

export const entry = {
  id: "icon-button",
  title: "IconButton",
  family: "actions",
  source: "renderer/components/common/IconButton.tsx",
  exports: ["IconButton"],
  purpose: "A square (36, or 44 with size lg) ghost button that shows only a pixel icon. The label is required: it becomes the tooltip and the accessible name. Use it where the icon is already understood, such as a row's move or delete buttons.",
  useFor: [
    "Row actions in a list: move up, move down, duplicate and delete a tea.",
    "Undo and redo in an editor's bar, and Undo on a Home change.",
    "Close and dismiss controls on dialogs and toasts.",
  ],
  notFor: [
    "A command that needs words to be understood: use Button with a label, icon optional.",
    "A two-state option set: use Segmented.",
    "An icon-only action with no label to give it: the component will not accept one, so write a Button instead.",
  ],
  snippet: "<IconButton icon=\"copy\" label=\"Duplicate\" onClick={onDuplicate} />\n<IconButton icon=\"trash\" label=\"Delete\" onClick={onDelete} />\n<IconButton icon=\"chevronUp\" label=\"Move up (Alt+Up)\" disabled={!up} onClick={() => move(-1)} />",
  specimens: [
    {
      label: "Default",
      render: () => (
        <div className="styleguide-row">
          <IconButton icon="folder" label="Open folder" onClick={() => {}} />
          <IconButton icon="copy" label="Copy path" onClick={() => {}} />
          <IconButton icon="close" label="Dismiss" onClick={() => {}} />
        </div>
      ),
    },
    {
      label: "Large, 44", notInUse: true,
      render: () => <IconButton icon="settings" label="Settings" size="lg" onClick={() => {}} />,
    },
    {
      label: "Disabled",
      render: () => (
        <div className="styleguide-row">
          <IconButton icon="chevronUp" label="Move up (Alt+Up)" disabled />
          <IconButton icon="trash" label="Delete" disabled />
        </div>
      ),
    },
    {
      label: "Pressed (aria-pressed)", notInUse: true,
      render: () => (
        <div className="styleguide-row">
          <IconButton icon="pin" label="Pin to the top" aria-pressed={false} onClick={() => {}} />
          <IconButton icon="pin" label="Unpin" aria-pressed={true} onClick={() => {}} />
        </div>
      ),
    },
    {
      label: "Active (active prop)", notInUse: true,
      render: () => (
        <div className="styleguide-row">
          <IconButton icon="settings" label="Settings" active={false} onClick={() => {}} />
          <IconButton icon="settings" label="Close settings" active onClick={() => {}} />
        </div>
      ),
    },
    {
      label: "Toggled, live", notInUse: true,
      render: () => (
        <Live initial={false}>
          {(pinned, set) => (
            <IconButton icon="pin" label={pinned ? "Unpin" : "Pin to the top"} aria-pressed={pinned} onClick={() => set(!pinned)} />
          )}
        </Live>
      ),
    },
    {
      label: "In a card footer", wide: true,
      render: () => (
        <Live initial={false}>
          {(pinned, set) => (
            <div className="styleguide-row">
              <IconButton icon="folder" label="Open folder" onClick={() => {}} />
              <IconButton icon="save" label="Open terminal here" onClick={() => {}} />
              <IconButton icon="copy" label="Copy path" onClick={() => {}} />
              <IconButton icon="pin" label="Pin to the top" aria-pressed={pinned} onClick={() => set(!pinned)} />
              <IconButton icon="info" label="Edit tea" onClick={() => {}} />
            </div>
          )}
        </Live>
      ),
    },
  ],
  notes: [
    "The label is the tooltip and the accessible name: it should say the command in full, such as Move up (Alt+Up).",
  ],
} satisfies CatalogueEntry;
