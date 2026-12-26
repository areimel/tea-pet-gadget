import { useContract, type ContentDocApi } from "../../content";
import { PetPreview } from "./PetPreview";
import { readAnimations } from "../../../shared/edits/pets";
import { ReactionRow } from "./ReactionRow";

/** What the pet does in each state, beside a preview of it. */
export function ReactionsTab({ doc }: { doc: ContentDocApi }) {
  const { contract, error } = useContract();
  if (!contract) return <p className="hint">{error ? `The reactions can't be listed yet: ${error}` : "Loading the reactions"}</p>;
  const animations = readAnimations(doc.value).map((a) => a.name);
  return (
    <div className="pets-columns">
      <div className="pets-column">
        <table className="pets-reactions">
          <thead><tr><th scope="col">When</th><th scope="col">Animation</th><th scope="col">Movement</th></tr></thead>
          <tbody>
            {contract.petStates.map((state) => (
              <ReactionRow key={state} doc={doc} state={state} animations={animations}
                motions={contract.petMotions} order={contract.petStates} />
            ))}
          </tbody>
        </table>
      </div>
      <div className="pets-column is-preview"><PetPreview doc={doc} contract={contract} /></div>
    </div>
  );
}
