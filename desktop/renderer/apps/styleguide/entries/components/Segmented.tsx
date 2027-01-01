import { Field } from "../../../../components/common/Field";
import { Segmented } from "../../../../components/common/Segmented";
import { Live } from "../../Live";
import type { CatalogueEntry } from "../../types";

const STATUS = [
  { value: "active", label: "Active" },
  { value: "paused", label: "Paused" },
  { value: "archived", label: "Archived" },
];

const MODES = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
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
    "Switching between parts of an editor: Part of the pet to edit, What to change.",
    "A few exclusive choices: What to install, Zoom, Reaction to play.",
  ],
  notFor: [
    "Yes/no settings: use Switch.",
    "Long lists or options that come from data: use a Dropdown.",
    "Moving between screens: the title bar buttons do that.",
  ],
  snippet: "<Segmented label=\"Mode\" value={mode}\n  options={[{ value: \"light\", label: \"Light\" },\n    { value: \"dark\", label: \"Dark\" }]}\n  onChange={setMode} />",
  specimens: [
    {
      label: "Two options",
      render: () => (
        <Live initial={"light"}>{(v, set) => <Segmented label="Mode" options={MODES.slice(0, 2)} value={v} onChange={set} />}</Live>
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
        <Field label="Mode">
          <Live initial={"system"}>{(v, set) => <Segmented label="Mode" options={MODES} value={v} onChange={set} />}</Live>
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
