import { Button } from "../../../../components/common/Button";
import { EmptyState } from "../../../../components/common/EmptyState";
import type { CatalogueEntry } from "../../types";

export const entry = {
  id: "empty-state",
  title: "EmptyState",
  family: "feedback",
  source: "renderer/components/common/EmptyState.tsx",
  exports: ["EmptyState"],
  purpose: "What a screen or region shows when there is nothing to show: it says what is missing and offers the next action. Also used when a file cannot be read and when a screen stops working.",
  useFor: [
    "A list with no records yet: No teas yet, with a line on how to add one.",
    "A file or list that cannot be read: The list of teas can't be read, with what to do next.",
    "A screen that failed to draw: the error screen, with Try again and Go to home.",
  ],
  notFor: [
    "A short in-place hint inside a popup list, such as the command palette's no-match line: use a plain status paragraph.",
    "Transient news about an action: use Toast.",
    "A field that has no value yet: leave it empty or use a placeholder.",
  ],
  snippet: "<EmptyState icon=\"cup\" title=\"No teas yet\"\n  body=\"Add a tea with its water temperature and steep times.\"\n  action={<Button variant=\"primary\" icon=\"plus\">Add a tea</Button>} />",
  specimens: [
    { label: "Title only", wide: true, render: () => <EmptyState title="No teas yet" /> },
    { label: "With icon", wide: true, render: () => <EmptyState icon="cup" title="No teas yet" /> },
    {
      label: "With body", wide: true,
      render: () => <EmptyState title="No pets yet" body="Pets you add will be listed here." />,
    },
    {
      label: "With action", wide: true,
      render: () => (
        <EmptyState icon="search" title="No teas match" body="Nothing fits the search you have typed."
          action={<Button variant="quiet" icon="close">Clear search</Button>} />
      ),
    },
    {
      label: "Long body", wide: true,
      render: () => (
        <EmptyState icon="warning" title="This screen stopped working"
          body="Something went wrong while drawing it: Cannot read properties of undefined (reading 'cup'). Your saved data is not affected."
          action={<Button variant="quiet" icon="refresh">Try again</Button>} />
      ),
    },
  ],
  notes: [
    "Copy convention: the title is a plain statement of what is missing (No teas yet, No teas match, The list of teas can't be read), not an apology. The body says what to do or what is unaffected, in full sentences. The action names the next step in sentence case: Add a tea, Clear search, Try again, Go to home.",
    "Use a primary button when the action creates the first record, a quiet one for recovery (Try again, Clear search, Go to home).",
  ],
} satisfies CatalogueEntry;
