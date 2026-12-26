/** The `layout` block every screen shares: the two curved button labels and the notice. */
import { SectionHead } from "../../components/common/SectionHead";
import { type ContentDocApi, YamlNumberField } from "../../content";
import { Group } from "./parts";
import { LAYOUT_GROUPS } from "../../../shared/edits/themes";

export function LayoutPanel({ doc }: { doc: ContentDocApi }) {
  return (
    <>
      <SectionHead title="Buttons and notice" />
      <p className="hint">These are drawn over every screen.</p>
      {LAYOUT_GROUPS.map((group) => (
        <Group key={group.title} title={group.title} path={group.path}>
          {group.fields.map((field) => (
            <YamlNumberField key={field.label} doc={doc} path={[...group.path, ...field.path]} label={field.label} hint={field.hint} />
          ))}
        </Group>
      ))}
    </>
  );
}
