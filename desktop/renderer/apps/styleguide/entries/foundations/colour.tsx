import { COLOR_TOKENS } from "../../../../theme/tokenList";
import { ColourSwatches, type SwatchSpec } from "../../FoundationParts";
import type { CatalogueEntry } from "../../types";

// The names come from tokenList.ts and the values from the page, so only the job of each colour is written here.
const ROLE: Record<(typeof COLOR_TOKENS)[number], string> = {
  meadow: "The page ground", band: "Bands on the ground", edge: "The green step under a card",
  cream: "Cards, sheets, dialogs", sand: "Quiet fills and rules", "tile-hover": "Pointer over a tile", paper: "Fields and wells",
  bark: "Text and the pixel border", ink: "Text on amber", muted: "Small text on cream or paper", "muted-strong": "Small text on meadow",
  amber: "Primary buttons", "amber-edge": "The foot of a button, bullets", "amber-light": "Highlights", "amber-selected": "The selected item",
  bar: "A steep still to come", "bar-on": "A steep done or running",
  dusk: "Dark chrome: header and footer", "dusk-side": "Sidebar", "dusk-field": "Fields on dusk", "dusk-hover": "Pointer on dusk",
  "dusk-text": "Text on dusk", focus: "Focus ring on light", "focus-dusk": "Focus ring on dusk", online: "Device connected",
  danger: "Destructive actions and errors", success: "Done and healthy",
  "gadget-body": "The drawn gadget", "gadget-rim": "Its rim", "key-a": "Key A", "key-a-light": "Key A highlight",
  "key-b": "Key B", "key-b-light": "Key B highlight",
};

const SWATCHES: SwatchSpec[] = COLOR_TOKENS.map((name) => ({ name, role: ROLE[name] }));

export const entry = {
  id: "colour",
  title: "Colour",
  family: "foundations",
  source: "renderer/theme/tokens.css",
  exports: ["renderer/theme/tokenList.ts"],
  purpose: "One fixed, light palette: meadow ground, cream surfaces, bark text, amber actions and dusk chrome. Each is a Tailwind colour (bg-cream, text-bark) and a variable (--color-cream).",
  useFor: ["Any colour in a class or a style rule, by token name.", "muted-strong for small text on meadow; muted for small text on cream or paper."],
  notFor: ["Raw hex or rgba outside renderer/theme/.", "Telling states apart by colour alone."],
  snippet: "<section className=\"px-card bg-cream text-bark\">\n  <p className=\"text-sm text-muted\">Last saved</p>\n</section>",
  specimens: [
    { label: "Palette", wide: true, render: () => <ColourSwatches tokens={SWATCHES} /> },
    {
      label: "Muted text on its ground", wide: true,
      render: () => (
        <div className="styleguide-row">
          <p className="bg-meadow p-3 text-sm text-muted-strong">muted-strong on meadow</p>
          <p className="bg-cream p-3 text-sm text-muted">muted on cream</p>
        </div>
      ),
    },
  ],
  notes: ["shadcn's names (background, primary, destructive, ring and the rest) point at these colours in tokens.css."],
} satisfies CatalogueEntry;
