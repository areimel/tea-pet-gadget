import { Stepper } from "../../../../components/common/Stepper";
import { Live } from "../../Live";
import type { CatalogueEntry } from "../../types";

const noop = () => {};

export const entry = {
  id: "stepper",
  title: "Stepper",
  family: "inputs",
  source: "renderer/components/common/Stepper.tsx",
  exports: ["Stepper", "StepperProps"],
  purpose: "Minus, a value that can also be typed, plus. It holds no limits: the checker says when a value will not do.",
  useFor: ["A number that is often nudged: a steep time, a water temperature."],
  notFor: [
    "Text, or a number that is only ever typed: use TextField.",
    "A choice among a few named values: use Segmented.",
  ],
  snippet: "<Stepper label=\"Water\" value={temp} onChange={setTemp} step={5} suffix=\"°C\"\n  decreaseLabel=\"5 degrees cooler\" increaseLabel=\"5 degrees hotter\" error={problem} />",
  specimens: [
    {
      label: "Live, with a unit",
      render: () => (
        <Live initial="95">
          {(value, set) => <Stepper label="Water" value={value} onChange={set} step={5} suffix="°C" decreaseLabel="5 degrees cooler" increaseLabel="5 degrees hotter" />}
        </Live>
      ),
    },
    {
      label: "Not a number: the buttons are off",
      render: () => <Stepper label="Steep 3" value="soon" onChange={noop} step={5} decreaseLabel="5 seconds less" increaseLabel="5 seconds more" />,
    },
    {
      label: "Error",
      render: () => <Stepper label="Water" value="500" onChange={noop} step={5} suffix="°C" decreaseLabel="5 degrees cooler" increaseLabel="5 degrees hotter" error="Water cannot be that hot." />,
    },
    {
      label: "Disabled",
      render: () => <Stepper label="Steep 3" value="25" onChange={noop} step={5} suffix="s" decreaseLabel="5 seconds less" increaseLabel="5 seconds more" disabled />,
    },
  ],
  notes: ["value is raw text, so a half-typed entry is kept. For a form such as m:ss pass parse and format together."],
} satisfies CatalogueEntry;
