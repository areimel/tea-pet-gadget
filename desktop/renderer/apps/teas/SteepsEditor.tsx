/** One small number box per steep; each writes only its own list item. */
import { Button } from "../../components/common/Button";
import { FieldError } from "../../components/common/Field";
import { IconButton } from "../../components/common/IconButton";
import { type ContentDocApi, useFieldError, YamlNumberField } from "../../content";
import { addSteep, formatSeconds, removeSteep } from "../../../shared/edits/teas";

export function SteepsEditor({ doc, tea, steeps }: { doc: ContentDocApi; tea: number; steeps: unknown[] | null }) {
  const error = useFieldError(["teas", tea, "steeps"]);
  return (
    <fieldset className="teas-steeps">
      <legend className="field-label">Steep times, in seconds</legend>
      <ol className="teas-steep-list">
        {(steeps ?? []).map((seconds, i) => (
          <li key={i} className="teas-steep">
            <span className="label">{`Steep ${i + 1}`}</span>
            <div className="teas-steep-row">
              <YamlNumberField doc={doc} path={["teas", tea, "steeps", i]} label={`Steep ${i + 1}, seconds`} hideLabel />
              <IconButton icon="close" label={`Remove steep ${i + 1}`} onClick={() => doc.edit((t) => removeSteep(t, tea, i))} />
            </div>
            <span className="field-hint">{formatSeconds(seconds)}</span>
          </li>
        ))}
      </ol>
      {!steeps && <p className="field-hint">This tea has no list of steep times yet.</p>}
      {error && <FieldError id="teas-steeps-error">{error}</FieldError>}
      <Button variant="quiet" icon="plus" onClick={() => doc.edit((t) => addSteep(t, tea))}>Add a steep</Button>
    </fieldset>
  );
}
