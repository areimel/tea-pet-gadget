import { Badge } from "../../../../components/common/Badge";
import { Card, CardBody } from "../../../../components/common/Card";
import { KeyValue, KeyValueList } from "../../../../components/common/KeyValue";
import type { CatalogueEntry } from "../../types";

export const entry = {
  id: "key-value",
  title: "KeyValue",
  family: "display",
  source: "renderer/components/common/KeyValue.tsx",
  exports: ["KeyValueList", "KeyValue"],
  purpose: "A definition list of facts about one thing: a small bold label on the left and a value on the right that is cut with an ellipsis when too long. Use it to show read-only traits of one thing, such as a file or a record.",
  useFor: [
    "Versions and facts in Settings > About: Version, Electron, Chrome.",
    "The source and firmware versions of the Build screen's source panel.",
    "Any read-only fact where the value may be a node, such as a link or a badge.",
  ],
  notFor: [
    "Editable values: use a Field with a TextField, as in the edit dialog.",
    "Long text that must wrap, such as notes or a description: use a paragraph.",
    "A list of selectable things: use List.",
  ],
  snippet: "<KeyValueList>\n  <KeyValue label=\"Version\">0.1.0</KeyValue>\n  <KeyValue label=\"Folder\" title={path}>{path}</KeyValue>\n</KeyValueList>",
  specimens: [
    {
      label: "Several rows", width: 320,
      render: () => (
        <KeyValueList>
          <KeyValue label="Version">0.1.0</KeyValue>
          <KeyValue label="Electron">31.2.0</KeyValue>
          <KeyValue label="Chrome">126.0</KeyValue>
        </KeyValueList>
      ),
    },
    {
      label: "Long value truncates", width: 240,
      render: () => (
        <KeyValueList>
          <KeyValue label="Folder">~/code_projects/hardware-projects/tea-pet-gadget/desktop</KeyValue>
          <KeyValue label="Platform" title="Linux, with a long description">Linux, with a long description</KeyValue>
        </KeyValueList>
      ),
    },
    {
      label: "Value is a node", width: 320,
      render: () => (
        <KeyValueList>
          <KeyValue label="Status"><Badge>2 changes</Badge></KeyValue>
          <KeyValue label="Website"><a href="https://example.com/tea-pet-studio">example.com/tea-pet-studio</a></KeyValue>
        </KeyValueList>
      ),
    },
    {
      label: "Inside a card body", width: 320,
      render: () => (
        <Card aria-label="Source">
          <CardBody>
            <KeyValueList>
              <KeyValue label="Firmware source">0.1.0</KeyValue>
              <KeyValue label="Your firmware version">0.1.0-custom</KeyValue>
            </KeyValueList>
          </CardBody>
        </Card>
      ),
    },
  ],
  notes: [
    "title (the hover text) defaults to the value only when it is a string. Pass title when the value is a node or when the hover should say more, such as a longer description of a short value.",
  ],
} satisfies CatalogueEntry;
