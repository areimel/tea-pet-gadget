import { ICON_NAMES, Icon } from "../../../../components/common/Icon";
import type { CatalogueEntry } from "../../types";

export const entry = {
  id: "icons",
  title: "Icons",
  family: "foundations",
  source: "renderer/components/common/Icon.tsx",
  exports: ["Icon", "IconName", "ICON_NAMES"],
  purpose: "The app's own pixel icons on a 12 by 12 grid, no icon library. They take the colour of the text around them, and their size snaps to 12, 24 or 36.",
  useFor: ["Icon-only buttons through IconButton, with a label.", "A leading mark in a button or list row."],
  notFor: ["Decoration beside a heading.", "Meaning without a text label or tooltip."],
  snippet: "<Icon name=\"search\" size={24} />",
  specimens: [
    {
      label: "All icons at 24 and 12", wide: true,
      render: () => (
        <ul className="styleguide-icons">
          {ICON_NAMES.map((n) => (
            <li key={n} className="styleguide-icon">
              <span className="styleguide-icon-pair"><Icon name={n} size={24} /><Icon name={n} size={12} /></span>
              <code>{n}</code>
            </li>
          ))}
        </ul>
      ),
    },
  ],
} satisfies CatalogueEntry;
