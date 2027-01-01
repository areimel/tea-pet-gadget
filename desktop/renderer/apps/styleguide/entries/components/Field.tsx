import { useId } from "react";
import { Dropdown } from "../../../../components/common/Dropdown";
import { Field, FieldError, FieldLabel } from "../../../../components/common/Field";
import { Segmented } from "../../../../components/common/Segmented";
import { Switch } from "../../../../components/common/Switch";
import { SETTINGS_ROWS } from "../../../../settings/rows";
import { Live } from "../../Live";
import type { CatalogueEntry } from "../../types";

const noop = () => {};
const PARTS = [{ value: "colours", label: "Colours" }, { value: "layout", label: "Layout" }, { value: "styles", label: "Text styles" }];
function Parts() {
  const id = useId();
  return (
    <div className="styleguide-stack">
      <FieldLabel htmlFor={id}>Address</FieldLabel>
      <FieldError id={`${id}-error`}>Use an https address.</FieldError>
    </div>
  );
}
const EDITORS = [{ value: "editor", label: "Visual Studio Code" }, { value: "zed", label: "Zed" }];

export const entry = {
  id: "field",
  title: "Field",
  family: "inputs",
  source: "renderer/components/common/Field.tsx",
  exports: ["Field", "FieldLabel", "FieldError"],
  purpose: "Field puts a label, one control and an optional hint together for controls that have no label of their own (Switch, Segmented, Dropdown, buttons). FieldLabel and FieldError are the two smaller parts the text inputs use inside themselves.",
  useFor: [
    "Settings rows: Notifications, Keep on top, Check for updates automatically.",
    "Labelled non-text controls in an editor: a Switch or a Dropdown bound to a value.",
    "FieldLabel and FieldError when building a new text-like input, so the label and error look like TextField's.",
  ],
  notFor: [
    "A text, search or date value: TextField and TextArea already render their own label and error. Wrapping them in Field doubles the label.",
    "A group heading or section title: use SectionHead.",
    "Helper text with no control to explain: use a paragraph with the .hint class. Field expects a control as its child.",
  ],
  snippet: "<Field label=\"Keep on top\" hint=\"Keeps the window above other windows.\">\n  <Switch checked={keepOnTop} label=\"Keep on top\" onChange={setKeepOnTop} />\n</Field>",
  specimens: [
    { label: "Plain", render: () => <Field label="Pinned"><Switch checked label="Keep on top" onChange={noop} /></Field> },
    { label: "With a hint", render: () => <Field label="Notifications" hint="Show a system notification when something finishes."><Switch checked={false} label="Notifications" onChange={noop} /></Field> },
    { label: "Wrapping a Segmented", render: () => <Field label="What to change" hint="Pick the part of the theme to edit."><Segmented label="What to change" options={PARTS} value="layout" onChange={noop} /></Field> },
    { label: "Wrapping a Dropdown", minHeight: 150, render: () => <Field label="Editor"><Dropdown label="Editor" buttonText="Visual Studio Code" options={EDITORS} selected="editor" defaultOpen onSelect={noop} /></Field> },
    {
      label: "Settings look: label left, control right", wide: true,
      render: () => (
        <div className={SETTINGS_ROWS}>
          <Live initial="colours">
            {(value, set) => (
              <Field label="What to change" hint="Pick the part of the theme to edit.">
                <Segmented label="What to change" options={PARTS} value={value} onChange={set} />
              </Field>
            )}
          </Live>
        </div>
      ),
    },
    {
      label: "Dialog look: stacked in two columns", wide: true,
      render: () => (
        <div className="form-grid">
          <Field label="Status"><Segmented label="Status" options={[{ value: "active", label: "Active" }, { value: "paused", label: "Paused" }]} value="active" onChange={noop} /></Field>
          <Field label="Pinned"><Switch checked label="Keep on top" onChange={noop} /></Field>
        </div>
      ),
    },
    {
      label: "FieldLabel and FieldError on their own",
      render: () => <Parts />,
    },
  ],
  notes: [
    "The label is bold and muted, the hint muted, the error in the danger colour. FieldLabel is built on components/ui/label.tsx.",
    "Pass htmlFor only when the control has an id to point at. Switch and Segmented carry their own aria-label, so the Field label is the visible copy of it and the call sites pass no htmlFor.",
    "Two looks, one component. Settings wraps the rows of each card in SETTINGS_ROWS (renderer/settings/rows.ts), where from 760px viewport width a field becomes two columns: label and hint on the left (13rem), control on the right. Below that width it stacks, like everywhere else. The dialogs use .form-grid, where each field stays stacked (label above, control below) inside the dialog's two equal columns. The component is identical; the screen's wrapper class decides. The settings specimen above only goes two-column in a window at least 760px wide.",
    "FieldLabel has a hidden prop that keeps the label for assistive tech only; FieldError takes an id, which the input links with aria-describedby (use joinIds from fieldModel to combine ids).",
  ],
} satisfies CatalogueEntry;
