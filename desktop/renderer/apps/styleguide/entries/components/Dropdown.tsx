import { Dropdown } from "../../../../components/common/Dropdown";
import { Live } from "../../Live";
import type { CatalogueEntry } from "../../types";

const OPTIONS = [
  { value: "recent", label: "Recently changed" },
  { value: "name", label: "Name" },
  { value: "added", label: "Date added" },
];

const noop = () => {};

export const entry = {
  id: "dropdown",
  title: "Dropdown",
  family: "inputs",
  source: "renderer/components/common/Dropdown.tsx",
  exports: ["Dropdown", "Option"],
  purpose: "A button that opens a short menu of labelled choices and keeps one selected. Reach for it when the owner picks exactly one value from a fixed list and the list should stay out of the way until asked for.",
  useFor: [
    "The item picker's choice of a tea or a pet, where the button text states the current choice.",
    "The animation and movement of a pet's reaction, and the screen to preview on the Pets screen.",
    "Any list of about three to ten fixed options where the selection is shown on the button itself.",
  ],
  notFor: [
    "Two or three options that should all be visible at once, such as the zoom of the Themes preview: use Segmented.",
    "A free-text value: use TextField.",
    "Commands or actions: a Dropdown keeps a selection, it does not run things. Use Button or the command palette.",
  ],
  snippet: "<Dropdown\n  label=\"Sort teas\"\n  buttonText={`Sort: ${sortLabel}`}\n  options={SORT_OPTIONS}\n  selected={sort}\n  onSelect={setSort}\n/>",
  specimens: [
    { label: "Closed, with text", render: () => <Dropdown label="Sort teas" buttonText="Sort: Name" options={OPTIONS} selected="name" onSelect={noop} /> },
    { label: "Icon only", notInUse: true, render: () => <Dropdown label="Sort teas" icon="settings" options={OPTIONS} selected="name" onSelect={noop} /> },
    { label: "Disabled", render: () => <Dropdown label="Sort teas" buttonText="Sort: Name" options={OPTIONS} selected="name" disabled onSelect={noop} /> },
    { label: "No options (disabled)", render: () => <Dropdown label="Pet" buttonText="None found" options={[]} selected="" onSelect={noop} /> },
    { label: "Open", minHeight: 170, render: () => <Dropdown label="Sort teas" buttonText="Sort: Name" options={OPTIONS} selected="name" defaultOpen onSelect={noop} /> },
    {
      label: "Open above", notInUse: true, minHeight: 170,
      render: () => (
        <div style={{ paddingTop: 130 }}>
          <Dropdown label="Sort teas" buttonText="Sort: Name" options={OPTIONS} selected="name" placement="above" defaultOpen onSelect={noop} />
        </div>
      ),
    },
    {
      label: "Live: pick an option",
      render: () => (
        <Live initial="name">
          {(value, set) => (
            <Dropdown label="Sort teas" buttonText={`Sort: ${OPTIONS.find((o) => o.value === value)?.label}`} options={OPTIONS} selected={value} onSelect={set} />
          )}
        </Live>
      ),
    },
  ],
  notes: [
    "Keyboard: Arrow Down, Enter or Space on the button opens the list; arrows, Home, End and typing move; Enter or Space picks; Escape closes and returns focus to the button. To screen readers and tests the button is a combobox named by label.",
    "The list is drawn over the page (a Radix select), so nothing clips it, and it moves to the other side when it does not fit. Values may be any string or number, \"\" included. An empty option list disables the button.",
    "defaultOpen exists for this page only: it draws the open list in place without moving focus. Screens never pass it.",
  ],
} satisfies CatalogueEntry;
