import { Hint } from "../../components/common/Hint";
import { SectionHead } from "../../components/common/SectionHead";
import { type ContentDocApi, YamlColorField } from "../../content";
import { colourNames } from "../../../shared/edits/themes";

export function ColoursPanel({ doc }: { doc: ContentDocApi }) {
  return (
    <>
      <SectionHead title="Colours" level={3} />
      <Hint>Changing a colour changes it everywhere the theme uses it.</Hint>
      {colourNames(doc.value).map((name) => <YamlColorField key={name} doc={doc} path={["colors", name]} label={name} />)}
    </>
  );
}
