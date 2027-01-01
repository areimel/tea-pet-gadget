import { SectionHead } from "../../components/common/SectionHead";
import { type ContentDocApi, YamlDropdown, YamlNumberField } from "../../content";
import { Group, options } from "./parts";
import { colourNames, styleNames } from "../../../shared/edits/themes";

export function StylesPanel({ doc }: { doc: ContentDocApi }) {
  const colours = options(colourNames(doc.value));
  return (
    <>
      <SectionHead title="Text styles" level={3} />
      {styleNames(doc.value).map((name) => (
        <Group key={name} title={name} path={["styles", name]}>
          <YamlDropdown doc={doc} path={["styles", name, "color"]} label="Colour" options={colours} />
          <YamlDropdown doc={doc} path={["styles", name, "outline"]} label="Outline" optional options={colours} />
          <YamlNumberField doc={doc} path={["styles", name, "scale"]} label="Size (times)" optional hint="Empty: normal size" step={1} />
        </Group>
      ))}
    </>
  );
}
