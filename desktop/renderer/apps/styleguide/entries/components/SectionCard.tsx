import { Button } from "../../../../components/common/Button";
import { Hint } from "../../../../components/common/Hint";
import { SectionCard } from "../../../../components/common/SectionCard";
import type { CatalogueEntry } from "../../types";

export const entry = {
  id: "section-card",
  title: "SectionCard",
  family: "layout",
  source: "renderer/components/common/SectionCard.tsx",
  exports: ["SectionCard", "SectionCardProps"],
  purpose: "A cream card with a title, an optional thing beside the title and an optional footer. Screens are made of these.",
  useFor: ["Each part of a section screen.", "A footer for the card's own action and a word about it."],
  notFor: [
    "One record in a list: use Card.",
    "A message or a warning: use Notice.",
    "The screen's title: use PageHeader.",
  ],
  snippet: "<SectionCard title=\"Build tools\" footer={<Button onClick={install}>Install</Button>}>\n  <Hint>Needed once.</Hint>\n</SectionCard>",
  specimens: [
    { label: "Title and content", render: () => <SectionCard title="Build tools"><p>Ready to build.</p></SectionCard> },
    {
      label: "Aside and footer", wide: true,
      render: () => (
        <SectionCard title="Teas" aside={<Button variant="quiet" icon="plus">Add a tea</Button>}
          footer={<><Button>Build and install</Button><Hint>Keeps your WiFi and mute settings.</Hint></>}>
          <p>Choose a tea.</p>
        </SectionCard>
      ),
    },
  ],
  notes: ["The title is an h2; pass level={3} for a card inside another titled part."],
} satisfies CatalogueEntry;
