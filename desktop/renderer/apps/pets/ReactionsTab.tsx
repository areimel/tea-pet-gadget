import { Hint } from "../../components/common/Hint";
import { SectionCard } from "../../components/common/SectionCard";
import { useContract, type ContentDocApi } from "../../content";
import { PetPreview } from "./PetPreview";
import { readAnimations } from "../../../shared/edits/pets";
import { ReactionRow } from "./ReactionRow";

/** What the pet does in each state, beside a preview of it. */
export function ReactionsTab({ doc }: { doc: ContentDocApi }) {
  const { contract, error } = useContract();
  if (!contract) return <Hint tone="onGround">{error ? `The reactions can't be listed yet: ${error}` : "Loading the reactions"}</Hint>;
  const animations = readAnimations(doc.value).map((a) => a.name);
  return (
    <div className="flex flex-wrap items-start gap-6">
      <div className="min-w-0 flex-[1_1_296px]">
        <SectionCard title="Reactions">
          <ul className="m-0 list-none p-0">
            {contract.petStates.map((state) => (
              <ReactionRow key={state} doc={doc} state={state} animations={animations}
                motions={contract.petMotions} order={contract.petStates} />
            ))}
          </ul>
        </SectionCard>
      </div>
      <div className="w-min min-w-72 flex-none"><PetPreview doc={doc} contract={contract} /></div>
    </div>
  );
}
