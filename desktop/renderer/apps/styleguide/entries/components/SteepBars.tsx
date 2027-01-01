import { SteepBars, type SteepBar } from "../../../../components/common/SteepBars";
import { Live } from "../../Live";
import type { CatalogueEntry } from "../../types";

const noop = () => {};
const steeps: SteepBar[] = [
  { label: "0:15", seconds: 15 }, { label: "0:20", seconds: 20 }, { label: "0:25", seconds: 25 },
  { label: "0:35", seconds: 35 }, { label: "0:50", seconds: 50 }, { label: "1:10", seconds: 70 },
];

export const entry = {
  id: "steep-bars",
  title: "SteepBars",
  family: "inputs",
  source: "renderer/components/common/SteepBars.tsx",
  exports: ["SteepBars", "SteepBarsProps", "SteepBar"],
  purpose: "The steeps of one tea as a bar chart, one button each, to pick the steep to change.",
  useFor: ["Choosing a steep, with a Stepper below for its time."],
  notFor: [
    "Any other chart, or a choice among named values: use Segmented.",
    "Changing a time: the bars only choose.",
  ],
  snippet: "<SteepBars steeps={[{ label: \"0:15\", seconds: 15 }, { label: \"0:20\", seconds: 20 }]}\n  selected={chosen} onSelect={setChosen} />",
  specimens: [
    {
      label: "Live", wide: true,
      render: () => <Live initial={2}>{(at, set) => <SteepBars steeps={steeps} selected={at} onSelect={set} />}</Live>,
    },
    {
      label: "A steep with a problem, text and no time", wide: true,
      render: () => (
        <SteepBars selected={0} onSelect={noop}
          steeps={[{ label: "0:15", seconds: 15 }, { label: "soon", seconds: null, error: true }, { label: "", seconds: null }, { label: "20:00", seconds: 1200, error: true }]} />
      ),
    },
  ],
  notes: ["It holds no limits: pass error when the checker has something to say about a steep."],
} satisfies CatalogueEntry;
