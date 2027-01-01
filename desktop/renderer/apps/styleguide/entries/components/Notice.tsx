import { Button } from "../../../../components/common/Button";
import { Notice } from "../../../../components/common/Notice";
import type { CatalogueEntry } from "../../types";

export const entry = {
  id: "notice",
  title: "Notice",
  family: "feedback",
  source: "renderer/components/common/Notice.tsx",
  exports: ["Notice", "NoticeProps", "NoticeTone"],
  purpose: "A boxed message with an icon that stays on the screen: information, a problem or a success.",
  useFor: ["Problems the checker found.", "Something to know before an action, with the button that answers it."],
  notFor: [
    "The passing result of a save: use Toast.",
    "A line of help: use Hint.",
    "An empty list: use EmptyState.",
  ],
  snippet: "<Notice tone=\"danger\" title=\"This did not build\" role=\"alert\" action={<Button onClick={retry}>Try again</Button>}>\n  {message}\n</Notice>",
  specimens: [
    { label: "Plain", wide: true, render: () => <Notice>Building needs about 2 GB of free space.</Notice> },
    { label: "Danger, with title and action", wide: true, render: () => <Notice tone="danger" title="This did not build" action={<Button variant="quiet">Try again</Button>}>A tea has no name.</Notice> },
    { label: "Success", wide: true, render: () => <Notice tone="success" title="Installed">Your gadget restarted with the new teas.</Notice> },
  ],
} satisfies CatalogueEntry;
