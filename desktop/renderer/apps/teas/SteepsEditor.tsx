/** The bars of a tea's steeps and one stepper for the chosen steep; each writes only its own list item. */
import { useCallback, useEffect, useState } from "react";
import { Button } from "../../components/common/Button";
import { FieldError } from "../../components/common/Field";
import { Hint } from "../../components/common/Hint";
import { SteepBars } from "../../components/common/SteepBars";
import { Stepper } from "../../components/common/Stepper";
import { type ContentDocApi, useFieldError } from "../../content";
import { addSteep, removeSteep } from "../../../shared/edits/teas";
import { formatKeyPath } from "../../../shared/yaml";
import { writeValue } from "../../../shared/edits/values";
import type { Draft } from "../../content/values";
import { steepBar, steepNumber, steepStored, steepText } from "./steepModel";

interface Props { doc: ContentDocApi; tea: number; steeps: unknown[] | null }

/** Claims one steep's place, so its message marks its bar even when another steep is chosen. */
function SteepClaim({ tea, steep, onError }: { tea: number; steep: number; onError(steep: number, error?: string): void }) {
  const error = useFieldError(["teas", tea, "steeps", steep]);
  useEffect(() => onError(steep, error), [steep, error, onError]);
  return null;
}

export function SteepsEditor({ doc, tea, steeps }: Props) {
  const listError = useFieldError(["teas", tea, "steeps"]);
  const [errors, setErrors] = useState<(string | undefined)[]>([]);
  const [chosen, setChosen] = useState(0);
  const [draft, setDraft] = useState<(Draft & { at: number }) | null>(null);
  const onError = useCallback((at: number, error?: string) => {
    setErrors((old) => {
      if (old[at] === error) return old;
      const next = [...old];
      next[at] = error;
      return next;
    });
  }, []);
  const values = steeps ?? [];
  const at = Math.max(0, Math.min(chosen, values.length - 1));
  const value = values[at];
  const select = (i: number) => {
    setChosen(i);
    setDraft(null);
  };
  const write = (typed: string) => {
    const path = ["teas", tea, "steeps", at];
    const stored = steepStored(typed);
    if (doc.edit((t) => writeValue(t, path, stored), formatKeyPath(path))) setDraft({ typed, stored, at });
  };

  return (
    <div className="grid min-w-0 gap-3">
      <span className="text-sm font-bold text-muted-strong">Steep times</span>
      {values.map((_, i) => <SteepClaim key={i} tea={tea} steep={i} onError={onError} />)}
      {values.length > 0 && <SteepBars steeps={values.map((v, i) => steepBar(v, !!errors[i]))} selected={at} onSelect={select} />}
      {!steeps && <Hint>This tea has no list of steep times yet.</Hint>}
      {listError && <FieldError id="teas-steeps-error">{listError}</FieldError>}
      <div className="flex flex-wrap items-end gap-3" onBlur={() => setDraft(null)}>
        {values.length > 0 && (
          <Stepper key={at} label={`Steep ${at + 1}`} step={5} parse={steepNumber} format={steepText}
            value={draft && draft.at === at && Object.is(draft.stored, value) ? draft.typed : steepText(value)}
            onChange={write} decreaseLabel="5 seconds less" increaseLabel="5 seconds more" error={errors[at]} />
        )}
        <div className="ml-auto flex flex-wrap gap-3 p-1">
          {values.length > 0 && (
            <Button variant="quiet" size="md" icon="trash" onClick={() => { if (doc.edit((t) => removeSteep(t, tea, at))) select(Math.max(0, at - 1)); }}>
              Remove this steep
            </Button>
          )}
          <Button variant="quiet" size="md" icon="plus" onClick={() => { if (doc.edit((t) => addSteep(t, tea))) select(values.length); }}>
            Add a steep
          </Button>
        </div>
      </div>
    </div>
  );
}
