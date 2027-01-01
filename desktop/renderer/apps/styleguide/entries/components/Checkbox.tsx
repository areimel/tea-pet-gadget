import { Checkbox } from "../../../../components/common/Checkbox";
import { Live } from "../../Live";
import type { CatalogueEntry } from "../../types";

export const entry = {
  id: "checkbox",
  title: "Checkbox",
  family: "inputs",
  source: "renderer/components/common/Checkbox.tsx",
  exports: ["Checkbox"],
  purpose: "A native checkbox drawn as a hard-edged pixel box that fills amber with a pixel tick when checked. The label is beside it, or kept only as the accessible name.",
  useFor: [
    "A yes/no choice that goes with an action, such as Erase everything first before installing.",
    "Extra things to show in a preview, such as Safe area.",
  ],
  notFor: [
    "A setting that takes effect at once: use Switch.",
    "Choosing one of several: use Segmented (or Dropdown for a long list).",
  ],
  snippet: "<Checkbox label=\"Erase everything first\" checked={erase} onChange={setErase}\n  disabled={running} />",
  specimens: [
    { label: "Unchecked", render: () => <Live initial={false}>{(on, set) => <Checkbox checked={on} label="Safe area" onChange={set} />}</Live> },
    { label: "Checked", render: () => <Live initial={true}>{(on, set) => <Checkbox checked={on} label="Erase everything first" onChange={set} />}</Live> },
    { label: "Label hidden", render: () => <Live initial={false}>{(on, set) => <Checkbox checked={on} label="Use this item" hideLabel onChange={set} />}</Live> },
    { label: "Disabled", render: () => <Checkbox checked={false} label="Locked" disabled onChange={() => {}} /> },
  ],
  notes: [
    "The real input is invisible and sits over the box, so keyboard, focus and screen readers use the native control.",
    "Extra input attributes (disabled, name, required) pass through. It stays a native input rather than a Radix one for that reason.",
  ],
} satisfies CatalogueEntry;
