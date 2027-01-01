import { Button } from "../../../../components/common/Button";
import { PageHeader } from "../../../../components/common/PageHeader";
import type { CatalogueEntry } from "../../types";

export const entry = {
  id: "page-header",
  title: "PageHeader",
  family: "layout",
  source: "renderer/components/common/PageHeader.tsx",
  exports: ["PageHeader", "PageHeaderProps"],
  purpose: "The top of a screen on the meadow ground: the screen's h1, one line about it, and at the right its state and buttons.",
  useFor: ["The first thing on a section screen.", "The screen's own actions, such as Save."],
  notFor: [
    "The title of a card: use SectionCard.",
    "A heading inside a screen: use SectionHead.",
  ],
  snippet: "<PageHeader title=\"Teas\" description=\"The teas your gadget offers.\" actions={<Button onClick={save}>Save</Button>} />",
  specimens: [
    { label: "Title only", wide: true, render: () => <PageHeader title="Teas" /> },
    {
      label: "Description, status and actions", wide: true,
      render: () => (
        <PageHeader title="Teas" description="The teas your gadget offers, and how long each steep takes."
          status="2 changes not saved" actions={<><Button variant="quiet">Undo</Button><Button>Save changes</Button></>} />
      ),
    },
  ],
} satisfies CatalogueEntry;
