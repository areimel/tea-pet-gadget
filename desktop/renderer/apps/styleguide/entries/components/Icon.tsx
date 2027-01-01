import { Button } from "../../../../components/common/Button";
import { Icon } from "../../../../components/common/Icon";
import type { CatalogueEntry } from "../../types";

export const entry = {
  id: "icon",
  title: "Icon",
  family: "display",
  source: "renderer/components/common/Icon.tsx",
  exports: ["Icon", "IconName", "ICON_NAMES"],
  purpose: "One line glyph from the app's own set, drawn in currentColor so it takes the colour of the text or control around it. It is decorative (aria-hidden): the words next to it or the label of its button carry the meaning.",
  useFor: [
    "A leading mark in a Button: the icon prop passes a name and draws it at 12.",
    "A small mark beside text: a pin, or the arrow on a link that opens outside the app.",
    "The glyph in an empty state, which EmptyState draws at 36.",
  ],
  notFor: [
    "A control with no visible text: use IconButton, which requires a label.",
    "A coloured status or a count: use Badge or StatusDot.",
    "An illustration or a logo: the set is one 24-pixel line glyph per name, with no colour of its own.",
  ],
  snippet: "<Icon name=\"folder\" />\n<Icon name=\"pin\" size={36} />",
  specimens: [
    {
      label: "Sizes",
      render: () => (
        <div className="styleguide-row">
          <span className="styleguide-small styleguide-inline"><Icon name="pin" size={12} /> 12</span>
          <span className="styleguide-small styleguide-inline"><Icon name="pin" /> 24 (default)</span>
          <span className="styleguide-small styleguide-inline"><Icon name="pin" size={36} /> 36</span>
        </div>
      ),
    },
    {
      label: "Inherits colour",
      render: () => (
        <div className="styleguide-row">
          <Icon name="info" />
          <span className="styleguide-muted styleguide-inline"><Icon name="info" /> Muted text colour</span>
          <Button variant="primary" icon="warning">Primary ink</Button>
          <Button variant="danger" icon="trash">Danger ink</Button>
        </div>
      ),
    },
    {
      label: "Names in use",
      render: () => (
        <div className="styleguide-row">
          <Icon name="folder" />
          <Icon name="save" />
          <Icon name="pin" />
          <Icon name="info" />
          <Icon name="copy" />
          <Icon name="plus" />
          <Icon name="refresh" />
          <Icon name="trash" />
          <Icon name="check" />
          <Icon name="warning" />
          <Icon name="external" />
        </div>
      ),
    },
    {
      label: "With text", wide: true,
      render: () => (
        <p>
          <span className="styleguide-inline"><Icon name="pin" size={12} /> Pinned</span>, and{" "}
          <span className="styleguide-inline">a link that opens outside the app <Icon name="external" size={12} /></span>
        </p>
      ),
    },
  ],
  notes: [
    "The full set is in the Icons entry under Foundations. Icon has no colour prop: set the colour on the parent.",
    "The size snaps to 12, 24 or 36: a size of 14 or 16 draws at 12, and 18 to 28 at 24. The default is 24, which IconButton uses.",
  ],
} satisfies CatalogueEntry;
