import { CopyField } from "../../../../components/common/CopyField";
import type { CatalogueEntry } from "../../types";

export const entry = {
  id: "copy-field",
  title: "Copy field",
  family: "inputs",
  source: "renderer/components/common/CopyField.tsx",
  exports: ["CopyField"],
  purpose: "A read-only box holding text the person takes somewhere else, with a Copy button under it.",
  useFor: ["A command to type in a terminal, or settings to paste into another program."],
  notFor: [
    "Text the person edits: use TextArea or TextField.",
    "A fact to read, not to copy: use KeyValue.",
  ],
  snippet: "<CopyField label=\"Command\" value=\"tea-pet guide\" />",
  specimens: [
    { label: "One line", render: () => <CopyField label="Command" value="tea-pet guide" /> },
    { label: "Several lines", render: () => <CopyField label="Settings" value={"{\n  \"command\": \"tea-pet\",\n  \"args\": [\"mcp\"]\n}"} /> },
  ],
  notes: [
    "The box is as tall as its text and cannot be resized.",
    "The label is for screen readers; put the visible words around it, for example in a Field.",
    "Copying goes through window:run, so the page needs no clipboard permission.",
  ],
} satisfies CatalogueEntry;
