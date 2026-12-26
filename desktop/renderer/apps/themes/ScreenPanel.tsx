/** "This screen": its background, its elements and the selected element's fields. */
import { List, ListRow } from "../../components/common/List";
import { SectionHead } from "../../components/common/SectionHead";
import { StatusDot } from "../../components/common/StatusDot";
import type { Contract } from "../../../shared/ipc/content";
import { type ContentDocApi, YamlDropdown } from "../../content";
import { elementPath } from "./dragModel";
import { ElementEditor } from "./ElementEditor";
import { colourNames, describeElement, elementsOf, problemsUnder, screenName } from "./themesModel";

interface Props {
  doc: ContentDocApi;
  contract: Contract | null;
  screen: string;
  selected: number | null;
  onSelect(index: number): void;
}

export function ScreenPanel({ doc, contract, screen, selected, onSelect }: Props) {
  const elements = elementsOf(doc.value, screen);
  const backgrounds = [{ value: "pet", label: "The pet's picture" },
    ...colourNames(doc.value).map((c) => ({ value: c, label: `Colour: ${c}` }))];
  return (
    <>
      <SectionHead title={screenName(screen)} />
      <YamlDropdown doc={doc} path={["screens", screen, "background"]} label="Background" options={backgrounds} />
      <List label="Things on this screen">
        {elements.map((element, i) => {
          const { title, detail } = describeElement(element);
          return (
            <ListRow key={i} title={title} secondary={detail || undefined} selected={i === selected} onSelect={() => onSelect(i)}
              meta={problemsUnder(doc.validation, doc.contentId, elementPath(screen, i)).length > 0
                ? <StatusDot tone="danger" hideLabel>Has a problem</StatusDot> : undefined} />
          );
        })}
      </List>
      <p className="hint">Adding, removing and reordering things is not possible here yet.</p>
      {selected !== null && selected < elements.length && (
        <ElementEditor key={`${screen}:${selected}`} doc={doc} contract={contract} screen={screen} index={selected} />
      )}
    </>
  );
}
