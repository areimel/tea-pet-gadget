import { Badge } from "../../../../components/common/Badge";
import { Button } from "../../../../components/common/Button";
import { Field } from "../../../../components/common/Field";
import { Kbd } from "../../../../components/common/Kbd";
import { Segmented } from "../../../../components/common/Segmented";
import type { CatalogueEntry } from "../../types";

export const entry = {
  id: "label",
  title: "The small label",
  family: "foundations",
  source: "renderer/theme/helpers.css",
  exports: [".label", ".kicker", ".bullet"],
  purpose: "Small extra-bold text that names a thing: a group, a column, a state. The kicker is a label led by an amber square.",
  useFor: ["Names, tags and commands in short runs of one to three words.", "A kicker above a block, led by the amber square."],
  notFor: ["Sentences or anything longer than a line.", "Upper-case copy: write sentence case."],
  snippet: "<p className=\"label\">Last saved</p>\n<p className=\"kicker\">Pinned</p>",
  specimens: [
    { label: ".label", render: () => <p className="label">Last saved</p> },
    { label: ".kicker", render: () => <p className="kicker">Pinned</p> },
    { label: ".bullet", render: () => <span className="bullet" /> },
    {
      label: "Beside other small parts", wide: true,
      render: () => (
        <div className="styleguide-row">
          <Button variant="quiet">Button</Button>
          <Badge>Badge</Badge>
          <Kbd k="Ctrl+K" />
          <Segmented label="Sample" options={[{ value: "a", label: "Segment" }, { value: "b", label: "Other" }]} value="a" onChange={() => {}} />
          <Field label="Field label"><span className="styleguide-muted">Field control</span></Field>
        </div>
      ),
    },
  ],
} satisfies CatalogueEntry;
