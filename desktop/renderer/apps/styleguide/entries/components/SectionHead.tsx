import { Button } from "../../../../components/common/Button";
import { SectionHead } from "../../../../components/common/SectionHead";
import type { CatalogueEntry } from "../../types";

export const entry = {
  id: "section-head",
  title: "SectionHead",
  family: "layout",
  source: "renderer/components/common/SectionHead.tsx",
  exports: ["SectionHead"],
  purpose: "The heading of a section inside a screen: set in the display face, with an optional action on the right. It is a real heading element, so it can be the start of a section's outline.",
  useFor: [
    "The groups of a theme panel: Colours, Layout and Text styles, as level 3.",
    "A part of one element's settings on a theme screen, as level 4.",
    "Groups of a form or a grid, with a class for spacing (className form-wide).",
  ],
  notFor: [
    "The heading of one card: use CardHeader and CardTitle, or SectionCard.",
    "A label on a single field: use the field's label.",
    "A row of buttons that is not a heading: use btn-row.",
  ],
  snippet: "<SectionHead title=\"Colours\" level={3} />\n<SectionHead title=\"Buttons and notice\" level={3} className=\"form-wide\" />",
  specimens: [
    {
      label: "Title only, level 2", wide: true,
      render: () => <SectionHead title="Teas" />,
    },
    {
      label: "With an action on the right", wide: true,
      render: () => <SectionHead title="Teas" end={<Button variant="link">Show all</Button>} />,
    },
    {
      label: "With a quiet button", wide: true,
      render: () => <SectionHead title="Teas" end={<Button variant="quiet" icon="plus">Add a tea</Button>} />,
    },
    {
      label: "Level 3", wide: true,
      render: () => <SectionHead title="Colours" level={3} />,
    },
    {
      label: "Level 4", wide: true,
      render: () => <SectionHead title="Name, format, saved" level={4} />,
    },
    {
      label: "Under a head: hint and muted text", wide: true,
      render: () => (
        <div className="styleguide-stack">
          <SectionHead title="Teas" />
          <p className="hint">Each tea is used the next time you build.</p>
          <p className="text-muted">Last edited 3 days ago</p>
        </div>
      ),
    },
  ],
  notes: [
    "The heading level is 2 by default. Screens use level 3 for the parts of a theme panel and for a form's groups, and level 4 for the settings of one element.",
    "hint (renderer/theme/helpers.css) is the small muted paragraph that explains a section or an empty state. text-muted is only the muted colour, for a single span or line of metadata.",
    "className is for spacing on the row only, such as form-wide in a form grid; it never changes the heading.",
  ],
} satisfies CatalogueEntry;
