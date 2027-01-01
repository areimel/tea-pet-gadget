import { ProgressBar } from "../../../../components/common/ProgressBar";
import type { CatalogueEntry } from "../../types";

export const entry = {
  id: "progress-bar",
  title: "ProgressBar",
  family: "feedback",
  source: "renderer/components/common/ProgressBar.tsx",
  exports: ["ProgressBar", "ProgressBarProps"],
  purpose: "How far a download, a build or an install has got. With no number it shows blocks that light in steps.",
  useFor: ["Work that takes more than a moment, under the words that say which step it is on."],
  notFor: ["A short request beside its control: use Spinner."],
  snippet: "<ProgressBar label=\"Install progress\" value={percent} />",
  specimens: [
    { label: "Part way", wide: true, render: () => <ProgressBar label="Install progress" value={62} /> },
    { label: "Empty and full", wide: true, render: () => <div className="styleguide-stack"><ProgressBar label="Not started" value={0} /><ProgressBar label="Done" value={100} /></div> },
    { label: "Unknown length", wide: true, render: () => <ProgressBar label="Preparing" value={null} /> },
  ],
  notes: ["With reduced motion the blocks stay still, every other one lit."],
} satisfies CatalogueEntry;
