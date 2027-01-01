import { TextArea } from "../../../../components/common/TextArea";
import { Live } from "../../Live";
import type { CatalogueEntry } from "../../types";

const noop = () => {};
const NOTES = "Brew the green tea at 80 degrees for two minutes.";

export const entry = {
  id: "text-area",
  title: "TextArea",
  family: "inputs",
  source: "renderer/components/common/TextArea.tsx",
  exports: ["TextArea"],
  purpose: "A multi-line input with its label above it, for prose the owner writes. It is resizable by default and keeps at least a few lines of height.",
  useFor: [
    "Free text across several lines in a form or a dialog (plain text, rows set to 4).",
    "Any value longer than a line that the owner types freely.",
    "A read-only block of text to copy: CopyField uses it for its box.",
  ],
  notFor: [
    "A single-line value: use TextField.",
    "Secrets or passwords.",
  ],
  snippet: "<TextArea\n  label=\"Description\"\n  value={draft.body}\n  rows={3}\n  onChange={(v) => set(\"body\", v)}\n  placeholder=\"Write something\"\n  maxLength={2000}\n/>",
  specimens: [
    { label: "With a value", render: () => <TextArea label="Notes" value={NOTES} rows={4} onChange={noop} /> },
    { label: "Empty with placeholder", render: () => <TextArea label="Description" value="" rows={3} placeholder="No description found" onChange={noop} /> },
    { label: "Monospace", notInUse: true, render: () => <TextArea label="Config" mono value={"{\n  \"name\": \"demo\"\n}"} rows={4} onChange={noop} /> },
    {
      label: "Fill (parent sets the height)", notInUse: true, width: 360,
      render: () => (
        <div style={{ height: 160, display: "flex", flexDirection: "column" }}>
          <TextArea label="Notes" fill value={NOTES} onChange={noop} />
        </div>
      ),
    },
    { label: "Invalid border only", notInUse: true, render: () => <TextArea label="Notes" invalid value="" rows={3} onChange={noop} /> },
    { label: "With an error message", notInUse: true, render: () => <TextArea label="Notes" value={NOTES} rows={3} error="Notes are too long." onChange={noop} /> },
    { label: "Disabled", notInUse: true, render: () => <TextArea label="Notes" value={NOTES} rows={3} disabled onChange={noop} /> },
    {
      label: "Live: type to edit",
      render: () => (
        <Live initial={NOTES}>
          {(value, set) => <TextArea label="Notes" value={value} rows={4} onChange={set} />}
        </Live>
      ),
    },
  ],
  notes: [
    "The same box as TextField, from components/ui/textarea.tsx.",
    "mono is for code-like text; no screen uses it yet. fill takes the full height of its parent and turns resizing off, so the parent needs a set height.",
    "Inside a form-grid a TextArea spans both columns on its own; a TextField needs form-wide to do that.",
    "rows and maxLength pass through to the native element. error shows the words under the field; invalid alone only draws the border.",
  ],
} satisfies CatalogueEntry;
