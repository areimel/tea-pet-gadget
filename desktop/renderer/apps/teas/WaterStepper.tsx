/** The water temperature, bound to the file as YamlNumberField binds a box. */
import { useState } from "react";
import { Stepper } from "../../components/common/Stepper";
import { type ContentDocApi, useBoundValue } from "../../content";
import { shownNumber, type Draft } from "../../content/values";
import { typedNumber } from "../../../shared/edits/values";

export function WaterStepper({ doc, tea }: { doc: ContentDocApi; tea: number }) {
  const { value, error, write } = useBoundValue(doc, ["teas", tea, "temp_c"]);
  const [draft, setDraft] = useState<Draft | null>(null);
  return (
    <div onBlur={() => setDraft(null)}>
      <Stepper label="Water temperature" value={shownNumber(draft, value)} step={5} suffix="°C" error={error}
        decreaseLabel="5 degrees cooler" increaseLabel="5 degrees hotter"
        onChange={(typed) => {
          const stored = typedNumber(typed);
          if (write(stored)) setDraft({ typed, stored });
        }} />
    </div>
  );
}
