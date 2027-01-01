/** The fields of the selected element. */
import { Hint } from "../../components/common/Hint";
import { KeyValue, KeyValueList } from "../../components/common/KeyValue";
import { SectionHead } from "../../components/common/SectionHead";
import type { Contract } from "../../../shared/ipc/content";
import { type ContentDocApi, YamlDropdown, YamlNumberField, YamlTextField } from "../../content";
import { atPath, elementPath } from "../../../shared/edits/elements";
import { fieldsFor, type FieldKey } from "../../../shared/edits/elementFields";
import { FIELD_ROW, options, Problem } from "./parts";
import { describeElement, elementsOf, styleNames } from "../../../shared/edits/themes";

interface Props { doc: ContentDocApi; contract: Contract | null; screen: string; index: number }

export function ElementEditor({ doc, contract, screen, index }: Props) {
  const element = elementsOf(doc.value, screen)[index];
  const { position, fields, readOnly } = fieldsFor(contract, element);
  const path = elementPath(screen, index);
  const field = (key: FieldKey) => {
    const at = [...path, key];
    if (key === "text") return <YamlTextField key={key} doc={doc} path={at} label="Words" />;
    if (key === "style") return <YamlDropdown key={key} doc={doc} path={at} label="Text style" options={options(styleNames(doc.value))} />;
    if (key === "align") return <YamlDropdown key={key} doc={doc} path={at} label="Alignment" optional options={options(contract?.aligns ?? [])} />;
    if (key === "chars") return <YamlNumberField key={key} doc={doc} path={at} label="Room for characters" step={1} />;
    return <YamlNumberField key={key} doc={doc} path={at} label="Size (times)" step={1} />;
  };
  return (
    <section className="flex flex-col gap-3 border-t-3 border-sand pt-3" aria-label="Selected element">
      <SectionHead title={`${describeElement(element).title} settings`} level={4} />
      <Problem path={path} />
      {position && (
        <>
          <div className={FIELD_ROW}>
            <YamlNumberField doc={doc} path={[...atPath(screen, index), 0]} label="Across" step={1} />
            <YamlNumberField doc={doc} path={[...atPath(screen, index), 1]} label="Down" step={1} />
          </div>
          <Problem path={atPath(screen, index)} />
        </>
      )}
      {fields.map(field)}
      {readOnly.length > 0 && (
        <>
          <Hint>Set by the theme, not changed here:</Hint>
          <KeyValueList>
            {readOnly.map(([key, value]) => <KeyValue key={key} label={key}>{value}</KeyValue>)}
          </KeyValueList>
        </>
      )}
    </section>
  );
}
