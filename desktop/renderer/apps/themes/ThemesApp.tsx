import { EditorFrame, ItemPicker, useContentDoc, useItemSelection } from "../../content";
import { ThemeEditor } from "./ThemeEditor";
import "./themes.css";

const COMMANDS = { save: "themes.save", undo: "themes.undo", redo: "themes.redo" };

export default function ThemesApp() {
  const selection = useItemSelection("theme");
  const doc = useContentDoc(selection.selected, COMMANDS);
  return (
    <EditorFrame title="Themes" className="themes" doc={doc} commands={COMMANDS}
      picker={<ItemPicker selection={selection} doc={doc} />}>
      <ThemeEditor key={doc.contentId ?? ""} doc={doc} />
    </EditorFrame>
  );
}
