/** The selected tea's fields. Keyed by position by the caller, so typing state never moves between teas. */
import { Hint } from "../../components/common/Hint";
import { SectionCard } from "../../components/common/SectionCard";
import { type ContentDocApi, YamlTextField } from "../../content";
import { SteepsEditor } from "./SteepsEditor";
import { WaterStepper } from "./WaterStepper";
import { teaTitle, type Tea } from "../../../shared/edits/teas";

export function TeaDetail({ doc, index, tea }: { doc: ContentDocApi; index: number; tea: Tea }) {
  return (
    <SectionCard title={teaTitle(tea)}>
      {tea.readable ? (
        <div className="grid min-w-0 gap-4">
          <YamlTextField doc={doc} path={["teas", index, "name"]} label="Name" />
          <WaterStepper doc={doc} tea={index} />
          <SteepsEditor doc={doc} tea={index} steeps={tea.steeps} />
        </div>
      ) : (
        <Hint>This entry in the file is not set up as a tea. Delete it, then add a new one.</Hint>
      )}
    </SectionCard>
  );
}
