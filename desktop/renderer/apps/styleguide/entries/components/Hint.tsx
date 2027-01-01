import { Hint } from "../../../../components/common/Hint";
import type { CatalogueEntry } from "../../types";

export const entry = {
  id: "hint",
  title: "Hint",
  family: "display",
  source: "renderer/components/common/Hint.tsx",
  exports: ["Hint", "HintProps"],
  purpose: "A small muted line of help. On a card it uses the muted colour; on the meadow (tone onGround) it uses the darker muted-strong colour.",
  useFor: ["A sentence under or beside a control that needs explaining."],
  notFor: [
    "Something that went wrong with a control: use FieldError.",
    "A message that must be noticed: use Notice.",
  ],
  snippet: "<Hint>Keep the USB cable plugged in.</Hint>\n<Hint tone=\"onGround\">Saved on this computer.</Hint>",
  specimens: [
    { label: "On a card", render: () => <div className="bg-cream p-3"><Hint>Saved on this computer.</Hint></div> },
    { label: "On the ground", render: () => <div className="bg-meadow p-3"><Hint tone="onGround">Saved on this computer.</Hint></div> },
  ],
} satisfies CatalogueEntry;
