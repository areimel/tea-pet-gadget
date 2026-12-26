import { EditorFrame, ItemPicker, useContentDoc, useItemSelection } from "../../content";
import { PetEditor } from "./PetEditor";
import "./pets.css";

const COMMANDS = { save: "pets.save", undo: "pets.undo", redo: "pets.redo" };

export default function PetsApp() {
  const selection = useItemSelection("pet");
  const doc = useContentDoc(selection.selected, COMMANDS);
  return (
    <EditorFrame title="Pets" doc={doc} commands={COMMANDS} className="pets"
      picker={<ItemPicker selection={selection} doc={doc} />}>
      <PetEditor key={doc.contentId} doc={doc} />
    </EditorFrame>
  );
}
