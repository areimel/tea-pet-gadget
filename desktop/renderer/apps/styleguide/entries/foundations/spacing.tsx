import { SIZE_TOKENS } from "../../../../theme/tokenList";
import { TokenRows } from "../../FoundationParts";
import type { CatalogueEntry } from "../../types";

const FRAMES = [
  { name: "px-border", look: "bg-cream" },
  { name: "px-card", look: "bg-cream" },
  { name: "px-button", look: "bg-amber text-ink press" },
];

export const entry = {
  id: "spacing",
  title: "Space and shape",
  family: "foundations",
  source: "renderer/theme/utilities.css",
  exports: ["px-border", "px-card", "px-button", "press", "tufts", "dusk"],
  purpose: "Square pixel shapes: a 3px bark border, hard edges and named control sizes. Radius is 0 everywhere and there are no soft shadows.",
  useFor: ["px-card for a card or sheet, px-button for a primary action, px-border for everything else framed.", "Spacing from Tailwind's scale (gap-2, p-4) and named sizes (h-control-md, w-sidebar)."],
  notFor: ["Rounded corners or blurred shadows.", "A frame with no room around it: the border is drawn outside the box, so leave 3px."],
  snippet: "<div className=\"px-card bg-cream p-4\">...</div>\n<button className=\"px-button press h-control-md bg-amber px-4\">Install</button>",
  specimens: [
    {
      label: "Frames", wide: true,
      render: () => (
        <div className="styleguide-row p-2">
          {FRAMES.map((f) => <span key={f.name} className={`${f.name} ${f.look} inline-block px-4 py-3 font-bold`}>{f.name}</span>)}
        </div>
      ),
    },
    { label: "Tiled ground (tufts)", render: () => <div className="tufts h-24" /> },
    { label: "Dark chrome (dusk)", render: () => <div className="dusk bg-dusk p-3 text-dusk-text"><button type="button" className="press">Tab to me</button></div> },
    {
      label: "Named sizes", wide: true,
      render: () => (
        <TokenRows
          names={SIZE_TOKENS.map((s) => `spacing-${s}`)}
          draw={(n) => <span className="styleguide-bar-sample" style={{ width: `var(--${n})` }} />}
        />
      ),
    },
  ],
} satisfies CatalogueEntry;
