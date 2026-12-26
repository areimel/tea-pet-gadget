import { useState } from "react";
import type { Contract } from "../../../shared/ipc/content";
import { Dropdown } from "../../components/common/Dropdown";
import { Segmented } from "../../components/common/Segmented";
import type { ContentDocApi } from "../../content";
import { ScreenPreview, useContentArt } from "../../preview";
import { screensWithPet } from "../../../shared/edits/themes";
import { stateLabel } from "./reactionLabels";

const screenLabel = (name: string) => name.replace(/_/g, " ");

/** The pet as edited, on the theme in use, playing one reaction. */
export function PetPreview({ doc, contract }: { doc: ContentDocApi; contract: Contract }) {
  const art = useContentArt({ doc });
  const [state, setState] = useState(contract.petStates[0] ?? "");
  const [chosen, setScreen] = useState<string | null>(null);
  if (!art.props) return <p className="hint">{art.problem ?? "Loading the preview"}</p>;

  const screens = screensWithPet(art.props.theme, contract.screens);
  const screen = chosen !== null && screens.includes(chosen) ? chosen : screens[0];
  if (screen === undefined) return <p className="hint">No screen of the current theme shows the pet.</p>;
  return (
    <div className="pets-preview">
      <div className="pets-states">
        <Segmented label="Reaction to play" value={state} onChange={setState}
          options={contract.petStates.map((s) => ({ value: s, label: stateLabel(s) }))} />
      </div>
      <ScreenPreview {...art.props} screen={screen} petState={state} slots={contract.slotExamples}
        circle={contract.circle} bezel />
      <Dropdown label="Screen to preview" selected={screen} buttonText={`Screen: ${screenLabel(screen)}`}
        options={screens.map((s) => ({ value: s, label: screenLabel(s) }))} onSelect={setScreen} />
    </div>
  );
}
