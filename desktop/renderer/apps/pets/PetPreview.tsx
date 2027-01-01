import { useState } from "react";
import type { Contract } from "../../../shared/ipc/content";
import { Dropdown } from "../../components/common/Dropdown";
import { Hint } from "../../components/common/Hint";
import { SectionCard } from "../../components/common/SectionCard";
import type { ContentDocApi } from "../../content";
import { ScreenPreview, useContentArt } from "../../preview";
import { screensWithPet } from "../../../shared/edits/themes";
import { ReactionTiles } from "./ReactionTiles";

const screenLabel = (name: string) => name.replace(/_/g, " ");

/** The pet as edited, on the theme in use, playing one reaction. */
export function PetPreview({ doc, contract }: { doc: ContentDocApi; contract: Contract }) {
  const art = useContentArt({ doc });
  const [state, setState] = useState(contract.petStates[0] ?? "");
  const [chosen, setScreen] = useState<string | null>(null);
  if (!art.props) return <Hint tone="onGround">{art.problem ?? "Loading the preview"}</Hint>;

  const screens = screensWithPet(art.props.theme, contract.screens);
  const screen = chosen !== null && screens.includes(chosen) ? chosen : screens[0];
  if (screen === undefined) return <Hint tone="onGround">No screen of the current theme shows the pet.</Hint>;
  return (
    <SectionCard title="Preview">
      <div className="flex flex-col items-stretch gap-3">
        <ReactionTiles states={contract.petStates} value={state} onChange={setState} />
        <ScreenPreview {...art.props} screen={screen} petState={state} slots={contract.slotExamples}
          circle={contract.circle} bezel="slim" scale={1} />
        <div className="self-start">
          <Dropdown label="Screen to preview" selected={screen} buttonText={`Screen: ${screenLabel(screen)}`}
            options={screens.map((s) => ({ value: s, label: screenLabel(s) }))} onSelect={setScreen} />
        </div>
      </div>
    </SectionCard>
  );
}
