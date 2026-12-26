/** The `layout` block every screen shares: the two curved button labels and the notice. */
import { SectionHead } from "../../components/common/SectionHead";
import { type ContentDocApi, YamlNumberField } from "../../content";
import { Group } from "./parts";

const BUTTONS = [{ key: "a", title: "Button A label" }, { key: "b", title: "Button B label" }] as const;

export function LayoutPanel({ doc }: { doc: ContentDocApi }) {
  return (
    <>
      <SectionHead title="Buttons and notice" />
      <p className="hint">These are drawn over every screen.</p>
      <Group title="Both button labels" path={["layout", "buttons"]}>
        <YamlNumberField doc={doc} path={["layout", "buttons", "radius"]} label="Distance from centre" />
      </Group>
      {BUTTONS.map(({ key, title }) => (
        <Group key={key} title={title} path={["layout", "buttons", key]}>
          <YamlNumberField doc={doc} path={["layout", "buttons", key, "angle"]} label="Angle (degrees)"
            hint="Clockwise from 12 o'clock" />
        </Group>
      ))}
      <Group title="Notice" path={["layout", "notice"]}>
        <YamlNumberField doc={doc} path={["layout", "notice", "at", 0]} label="Across (centre)" />
        <YamlNumberField doc={doc} path={["layout", "notice", "at", 1]} label="Down (first line)" />
        <YamlNumberField doc={doc} path={["layout", "notice", "line_height"]} label="Line spacing" />
      </Group>
    </>
  );
}
