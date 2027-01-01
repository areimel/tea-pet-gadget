import { useId } from "react";
import { Badge } from "../../../../components/common/Badge";
import { Icon } from "../../../../components/common/Icon";
import { IconButton } from "../../../../components/common/IconButton";
import { Kbd } from "../../../../components/common/Kbd";
import { List, ListRow } from "../../../../components/common/List";
import { Live } from "../../Live";
import type { CatalogueEntry } from "../../types";

const TEAS = ["Sencha", "Oolong", "Green tea"];

function Options() {
  const id = useId();
  const items: Array<[string, string]> = [["Go to Teas", "Ctrl+1"], ["Go to Pets", "Ctrl+2"], ["Refresh", "F5"]];
  return (
    <Live initial={0}>
      {(at, set) => (
        <List id={id} role="listbox" label="Commands">
          {items.map(([label, key], i) => (
            <ListRow key={label} optionId={`${id}-${i}`} selected={i === at} onSelect={() => set(i)}
              title={label} meta="Go" trailing={<Kbd k={key} />} />
          ))}
        </List>
      )}
    </Live>
  );
}

export const entry = {
  id: "list",
  title: "List",
  family: "display",
  source: "renderer/components/common/List.tsx",
  exports: ["List", "ListRow"],
  purpose: "A list of rows on cream, ruled with sand lines, each with a title, optional meta and a trailing control. Use it for short lists of things the owner manages or picks from.",
  useFor: [
    "A list of items with a title, a count and a remove button, such as the teas in their order.",
    "The command palette's results, in option mode with the active row following the arrow keys.",
    "A short pick-one list where the row title is the select button, such as the things on a theme screen.",
  ],
  notFor: [
    "Objects with several actions and facts, such as records: use Card.",
    "Facts about one thing (label and value pairs): use KeyValue.",
    "Choosing between two to four modes: use Segmented.",
  ],
  snippet: "<List label=\"Teas in the order the device shows them\">\n  {teas.map((t, i) => (\n    <ListRow key={t.id} title={t.name} meta={`${t.steeps} steeps`}\n      trailing={<IconButton icon=\"trash\"\n        label={`Delete ${t.name}`} onClick={() => remove(t.id)} />} />\n  ))}\n</List>",
  specimens: [
    {
      label: "Plain rows with meta and action", wide: true,
      render: () => (
        <List label="Teas">
          {TEAS.map((t, i) => (
            <ListRow key={t} title={t} meta={`${3 - i} steeps`}
              trailing={<IconButton icon="trash" label={`Delete ${t}`} onClick={() => {}} />} />
          ))}
        </List>
      ),
    },
    {
      label: "Selectable (click a row)", wide: true,
      render: () => (
        <Live initial={0}>
          {(at, set) => (
            <List label="Pets">
              {["Sprout", "Sage", "Mint"].map((n, i) => (
                <ListRow key={n} title={n} selected={i === at} onSelect={() => set(i)} />
              ))}
            </List>
          )}
        </Live>
      ),
    },
    {
      label: "Secondary line and leading icon", wide: true, notInUse: true,
      render: () => (
        <List label="Files">
          <ListRow leading={<Icon name="cup" size={24} />} title="Sencha" secondary="Green tea, 70 degrees" meta={<Badge>Default</Badge>} />
          <ListRow leading={<Icon name="cup" size={24} />} title="Oolong" secondary="Semi-oxidised, 90 degrees" />
        </List>
      ),
    },
    {
      label: "Wrapping title", width: 320, notInUse: true,
      render: () => (
        <List label="Teas">
          <ListRow wrap title="A tea name long enough to run onto a second line in a narrow list" meta="Mar 12" />
        </List>
      ),
    },
    { label: "Option mode (click to move the active row)", width: 360, render: () => <Options /> },
  ],
  notes: [
    "The chosen row is amber with a bark inset frame.",
    "Option mode (optionId) applies only when the list is a listbox driven by a field that keeps focus, as in the command palette: give List role=\"listbox\", each row an id (the palette derives them from a list id, which the field's aria-activedescendant points at), and move selected with the arrow keys. The row itself is clicked, not a button inside it.",
    "Without onSelect the title is plain text, so use that when the row's own control does the work.",
    "In the app the selectable rows (the teas, the things on a theme screen, the pet's animations), the secondary line (animations, theme screens) and option mode (the command palette) are used. leading and wrap are not used yet.",
  ],
} satisfies CatalogueEntry;
