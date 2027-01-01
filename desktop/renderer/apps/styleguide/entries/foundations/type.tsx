import { FONT_TOKENS, TEXT_SIZES } from "../../../../theme/tokenList";
import { TokenName, TokenRows } from "../../FoundationParts";
import type { CatalogueEntry } from "../../types";

const SAMPLE = "Teas, pets and themes";
const SIZE_USE: Record<(typeof TEXT_SIZES)[number], string> = {
  xs: "Labels, badges", sm: "Hints, secondary text", md: "Controls", base: "Body text", lg: "Lead text, h4",
  xl: "Short headings", "2xl": "h3, big buttons", "3xl": "h2", "4xl": "h1",
};

export const entry = {
  id: "type",
  title: "Type",
  family: "foundations",
  source: "renderer/theme/tokens.css",
  exports: ["renderer/theme/tokenList.ts"],
  purpose: "Nunito for text (400, 600, 700, 800) and Jersey 15 for headings, numbers and big buttons (one weight). Fonts are bundled, never loaded from a CDN.",
  useFor: ["Headings by element: h1 to h4 already carry the display face and their size.", "Sizes by class (text-sm, text-2xl), never a raw pixel value."],
  notFor: ["Bold on font-display: Jersey 15 has weight 400 only.", "Sentences in font-display."],
  snippet: "<h2>Teas</h2>\n<p className=\"text-sm font-semibold text-muted\">Steep times and temperatures.</p>",
  specimens: [
    {
      label: "Headings", wide: true,
      render: () => (
        <div className="styleguide-stack">
          <h1>Heading one</h1>
          <h2>Heading two</h2>
          <h3>Heading three</h3>
          <h4>Heading four</h4>
        </div>
      ),
    },
    {
      label: "Text weights",
      render: () => (
        <div className="styleguide-stack">
          <p>400: body text that keeps paragraphs easy to scan.</p>
          <p className="font-semibold">600: hints and secondary lines.</p>
          <p className="font-bold">700: control text.</p>
          <p className="font-extrabold">800: labels.</p>
        </div>
      ),
    },
    {
      label: "Faces", wide: true,
      render: () => (
        <TokenRows names={FONT_TOKENS.map((f) => `font-${f}`)} draw={(n) => <span className="text-xl" style={{ fontFamily: `var(--${n})` }}>Hamburgefonstiv 0123</span>} />
      ),
    },
    {
      label: "Size scale", wide: true,
      render: () => (
        <div className="styleguide-token-rows">
          {TEXT_SIZES.map((n) => (
            <div key={n} className="styleguide-type-row">
              <TokenName name={`text-${n}`} />
              <span className="styleguide-type-use">{SIZE_USE[n]}</span>
              <span className="styleguide-type-sample" style={{ fontSize: `var(--text-${n})` }}>{SAMPLE}</span>
            </div>
          ))}
        </div>
      ),
    },
  ],
} satisfies CatalogueEntry;
