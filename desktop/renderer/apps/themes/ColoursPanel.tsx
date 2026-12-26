import { SectionHead } from "../../components/common/SectionHead";
import { type ContentDocApi, YamlColorField } from "../../content";
import { colourNames } from "../../../shared/edits/themes";

export function ColoursPanel({ doc }: { doc: ContentDocApi }) {
  return (
    <>
      <SectionHead title="Colours" />
      <p className="hint">Changing a colour changes it everywhere the theme uses it.</p>
      {colourNames(doc.value).map((name) => <YamlColorField key={name} doc={doc} path={["colors", name]} label={name} />)}
    </>
  );
}
