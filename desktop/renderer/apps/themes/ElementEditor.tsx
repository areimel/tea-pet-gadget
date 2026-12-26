/** The fields of the selected element. */
import { KeyValue, KeyValueList } from "../../components/common/KeyValue";
import { SectionHead } from "../../components/common/SectionHead";
import type { Contract } from "../../../shared/ipc/content";
import { type ContentDocApi, YamlDropdown, YamlNumberField, YamlTextField } from "../../content";
import { atPath, elementPath } from "../../../shared/edits/elements";
import { fieldsFor, type FieldKey } from "../../../shared/edits/elementFields";
import { options, Problem } from "./parts";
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
    if (key === "chars") return <YamlNumberField key={key} doc={doc} path={at} label="Room for characters" />;
    return <YamlNumberField key={key} doc={doc} path={at} label="Size (times)" />;
  };
  return (
    <section className="themes-section" aria-label="Selected element">
      <SectionHead title={`${describeElement(element).title} settings`} level={3} />
      <Problem path={path} />
      {position && (
        <>
          <div className="form-grid">
            <YamlNumberField doc={doc} path={[...atPath(screen, index), 0]} label="Across" />
            <YamlNumberField doc={doc} path={[...atPath(screen, index), 1]} label="Down" />
          </div>
          <Problem path={atPath(screen, index)} />
        </>
      )}
      {fields.map(field)}
      {readOnly.length > 0 && (
        <>
          <p className="hint">Set by the theme, not changed here:</p>
          <KeyValueList>
            {readOnly.map(([key, value]) => <KeyValue key={key} label={key}>{value}</KeyValue>)}
          </KeyValueList>
        </>
      )}
    </section>
  );
}
