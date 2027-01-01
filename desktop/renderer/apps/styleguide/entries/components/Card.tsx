import { Badge } from "../../../../components/common/Badge";
import { Button } from "../../../../components/common/Button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "../../../../components/common/Card";
import type { CatalogueEntry } from "../../types";

const body = <CardContent><p>A short summary of what this group is.</p></CardContent>;

export const entry = {
  id: "card",
  title: "Card",
  family: "display",
  source: "renderer/components/common/Card.tsx",
  exports: ["Card", "CardHeader", "CardTitle", "CardContent", "CardBody", "CardFooter"],
  purpose: "A cream box with a hard border and a green step under it, for one group of things on the meadow ground. Compose it from a header (title, with room for a badge or action), content and a footer of actions.",
  useFor: [
    "A group on a screen with its own heading, such as the Build tools card or an animation's details in Pets.",
    "A block of facts or controls with a title and a footer, as the Device and Themes panels do.",
    "A card with a header badge or action on the right, such as the count on a Home card.",
  ],
  notFor: [
    "A heading on the ground without a box: use SectionHead.",
    "Facts about one thing: use KeyValue rows, inside a card if they need a frame.",
    "A single row in a short list: use ListRow.",
  ],
  snippet: "<Card aria-label=\"Teas\">\n  <CardHeader end={<Button icon=\"plus\">Add a tea</Button>}>\n    <CardTitle>Teas</CardTitle>\n  </CardHeader>\n  <CardContent>...</CardContent>\n  <CardFooter><Button variant=\"primary\">Build and install</Button></CardFooter>\n</Card>",
  specimens: [
    {
      label: "Header with a badge, content and footer", width: 320,
      render: () => (
        <Card aria-label="Changes">
          <CardHeader end={<Badge>2 changes</Badge>}><CardTitle>Install</CardTitle></CardHeader>
          {body}
          <CardFooter><Button variant="primary">Build and install</Button></CardFooter>
        </Card>
      ),
    },
    {
      label: "Header with an action", width: 320,
      render: () => (
        <Card aria-label="Teas">
          <CardHeader end={<Button icon="plus">Add a tea</Button>}><CardTitle>Teas</CardTitle></CardHeader>
          {body}
        </Card>
      ),
    },
    { label: "Content only", width: 320, render: () => <Card aria-label="Content only">{body}</Card> },
    {
      label: "Muted (missing source)", width: 320, notInUse: true,
      render: () => (
        <Card muted aria-label="Old pet">
          <CardHeader><CardTitle level={3}>Old pet</CardTitle></CardHeader>
          <CardContent><p>The pet's folder was moved or renamed.</p></CardContent>
        </Card>
      ),
    },
    {
      label: "Selected", width: 320, notInUse: true,
      render: () => <Card selected aria-label="Chosen card">{body}</Card>,
    },
    {
      label: "As a list item", width: 320, notInUse: true,
      render: () => (
        <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
          <Card as="li" aria-label="Sprout">{body}</Card>
        </ul>
      ),
    },
  ],
  notes: [
    "The border and the step are drawn outside the box: keep 3px around a card and 9px below it.",
    "article is the default element; section, div and li are the others. The card is not clickable itself.",
    "CardHeader takes children (or start) on the left and end on the right. CardBody is the older name of CardContent.",
  ],
} satisfies CatalogueEntry;
