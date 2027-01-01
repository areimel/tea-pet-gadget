import { Button } from "../../../../components/common/Button";
import { Spinner } from "../../../../components/common/Spinner";
import type { CatalogueEntry } from "../../types";

export const entry = {
  id: "spinner",
  title: "Spinner",
  family: "feedback",
  source: "renderer/components/common/Spinner.tsx",
  exports: ["Spinner"],
  purpose: "A row of four amber pixel blocks that light up in turn; it shows work is under way and the screen cannot show a result yet. It has a required label, which is read to screen readers.",
  useFor: [
    "Whole-screen loading: a screen that is still opening, such as Home or the editor while its file loads.",
    "A request in progress beside its control, such as a build or a preview being drawn.",
  ],
  notFor: [
    "A load that has a known length or a percentage: a bar would say how far it has got, a spinner cannot.",
    "A save or a click that finishes at once: show the result or a toast.",
    "Decoration in an empty state: use an Icon.",
  ],
  snippet: "<Spinner label=\"Refreshing\" />\n<Button variant=\"quiet\" disabled aria-busy>{busy && <Spinner label=\"Refreshing\" />}Refreshing</Button>",
  specimens: [
    {
      label: "Default",
      render: () => (
        <div className="styleguide-row">
          <Spinner label="Loading teas" />
        </div>
      ),
    },
    {
      label: "Beside text",
      render: () => (
        <div className="styleguide-row">
          <Spinner label="Refreshing" />
          <span className="styleguide-muted">Drawing the screen</span>
        </div>
      ),
    },
    {
      label: "In a button",
      render: () => (
        <div className="styleguide-row">
          <Button variant="quiet" disabled aria-busy>
            <Spinner label="Refreshing" />
            Refreshing
          </Button>
        </div>
      ),
    },
    {
      label: "Loading a screen", wide: true,
      render: () => (
        <div className="styleguide-row">
          <Spinner label="Opening your teas" />
          <Spinner label="Loading Settings" />
        </div>
      ),
    },
  ],
  notes: [
    "Each block is 6 by 12 pixels; there is no size prop. With reduced motion the blocks stop at stepped opacities.",
  ],
} satisfies CatalogueEntry;
