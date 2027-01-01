import { Field } from "../../../../components/common/Field";
import { Switch } from "../../../../components/common/Switch";
import { Live } from "../../Live";
import type { CatalogueEntry } from "../../types";

export const entry = {
  id: "switch",
  title: "Switch",
  family: "inputs",
  source: "renderer/components/common/Switch.tsx",
  exports: ["Switch"],
  purpose: "A square on/off toggle (bark when on) for one setting that takes effect at once. Use it where a setting is either on or off, and say what it is in the label beside it.",
  useFor: [
    "A yes/no setting in Settings, such as Notifications, Keep on top or Check for updates automatically.",
    "A true or false value of a field in an editor (YamlFields).",
  ],
  notFor: [
    "Choosing between three or more options: use Segmented.",
    "A value on a continuous range: use a number field (TextField).",
    "An action that runs once: use Button.",
  ],
  snippet: "<Switch checked={notifications} label=\"Notifications\"\n  onChange={setNotifications} />",
  specimens: [
    {
      label: "On",
      render: () => (
        <Live initial={true}>{(on, set) => <Switch checked={on} label="Keep on top" onChange={set} />}</Live>
      ),
    },
    {
      label: "Off",
      render: () => (
        <Live initial={false}>{(on, set) => <Switch checked={on} label="Keep on top" onChange={set} />}</Live>
      ),
    },
    { label: "Disabled, on", render: () => <Switch checked label="Keep on top" disabled onChange={() => {}} /> },
    { label: "Disabled, off", render: () => <Switch checked={false} label="Keep on top" disabled onChange={() => {}} /> },
    {
      label: "In a field", wide: true,
      render: () => (
        <div className="styleguide-row">
          <Field label="Notifications">
            <Live initial={true}>{(on, set) => <Switch checked={on} label="Notifications" onChange={set} />}</Live>
          </Field>
          <Field label="Keep on top">
            <Live initial={false}>{(on, set) => <Switch checked={on} label="Keep on top" onChange={set} />}</Live>
          </Field>
        </div>
      ),
    },
  ],
  notes: [
    "Built on components/ui/switch.tsx (Radix). The label is the accessible name and the tooltip; put visible words beside it, for example with Field.",
    "Hover and focus are live: point at it or press Tab. Space and Enter toggle it.",
  ],
} satisfies CatalogueEntry;
