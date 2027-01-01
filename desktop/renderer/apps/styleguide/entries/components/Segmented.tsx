import { Field } from "../../../../components/common/Field";
import { Segmented } from "../../../../components/common/Segmented";
import { Live } from "../../Live";
import type { CatalogueEntry } from "../../types";

const STATUS = [
  { value: "active", label: "Active" },
  { value: "paused", label: "Paused" },
  { value: "archived", label: "Archived" },
];

const PARTS = [
  { value: "colours", label: "Colours" },
  { value: "layout", label: "Layout" },
  { value: "styles", label: "Text styles" },
];

const ZOOM = [
  { value: "fit", label: "Fit" },
  { value: "actual", label: "Actual size" },
];

const RANGE = [
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "quarter", label: "Quarter" },
  { value: "year", label: "Year" },
];

export const entry = {
  id: "segmented",
  title: "Segmented",
  family: "inputs",
  source: "renderer/components/common/Segmented.tsx",
  exports: ["Segmented", "SegmentOption"],
  purpose: "A green strip of options where exactly one is chosen, the chosen one filled bark. Use it for a short, fixed set of choices that reads better side by side than in a menu.",
  useFor: [
    "Switching between parts of an editor: Part of the pet to edit (Pets), What to change (Themes).",
    "A few exclusive choices on a preview: Zoom on the Themes preview, and the Assistant to set up in Settings.",
  ],
  notFor: [
    "Yes/no settings: use Switch.",
    "Long lists or options that come from data: use a Dropdown.",
    "Moving between screens: use the sidebar.",
  ],
  snippet: "<Segmented label=\"Zoom\" value={zoom}\n  options={[{ value: \"fit\", label: \"Fit\" },\n    { value: \"actual\", label: \"Actual size\" }]}\n  onChange={setZoom} />",
  specimens: [
    {
      label: "Two options",
      render: () => (
        <Live initial={"fit"}>{(v, set) => <Segmented label="Zoom" options={ZOOM} value={v} onChange={set} />}</Live>
      ),
    },
    {
      label: "Three options",
      render: () => (
        <Live initial={"active"}>{(v, set) => <Segmented label="Status" options={STATUS} value={v} onChange={set} />}</Live>
      ),
    },
    {
      label: "Four options",
      render: () => (
        <Live initial={"month"}>{(v, set) => <Segmented label="Range" options={RANGE} value={v} onChange={set} />}</Live>
      ),
    },
    {
      label: "Wraps when narrow", width: 220,
      render: () => (
        <Live initial={"month"}>{(v, set) => <Segmented label="Range" options={RANGE} value={v} onChange={set} />}</Live>
      ),
    },
    {
      label: "In a field", wide: true,
      render: () => (
        <Field label="What to change">
          <Live initial={"layout"}>{(v, set) => <Segmented label="What to change" options={PARTS} value={v} onChange={set} />}</Live>
        </Field>
      ),
    },
  ],
  notes: [
    "Arrow keys move the choice and select it at once. Tab leaves the group. A choice cannot be cleared.",
    "It wraps onto more lines when narrow. Its root keeps the radiogroup role, which editors use to leave arrow keys alone.",
    "It has a 3px margin so the hard border has room.",
  ],
} satisfies CatalogueEntry;
