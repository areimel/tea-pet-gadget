/** The selected tea's fields. Keyed by position by the caller, so typing state never moves between teas. */
import { type ContentDocApi, YamlNumberField, YamlTextField } from "../../content";
import { SteepsEditor } from "./SteepsEditor";
import type { Tea } from "../../../shared/edits/teas";

export function TeaDetail({ doc, index, tea }: { doc: ContentDocApi; index: number; tea: Tea }) {
  if (!tea.readable) {
    return <p className="field-hint">This entry in the file is not set up as a tea. Delete it, then add a new one.</p>;
  }
  return (
    <>
      <div className="form-grid">
        <YamlTextField doc={doc} path={["teas", index, "name"]} label="Name" />
        <YamlNumberField doc={doc} path={["teas", index, "temp_c"]} label="Water temperature (°C)" />
      </div>
      <SteepsEditor doc={doc} tea={index} steeps={tea.steeps} />
    </>
  );
}
