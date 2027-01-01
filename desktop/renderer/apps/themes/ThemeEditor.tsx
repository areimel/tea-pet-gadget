/** Screen list, preview and properties of one open theme. */
import { useState, type KeyboardEvent } from "react";
import { Card } from "../../components/common/Card";
import { Notice } from "../../components/common/Notice";
import { SectionCard } from "../../components/common/SectionCard";
import { Segmented } from "../../components/common/Segmented";
import { type ContentDocApi, useContract } from "../../content";
import { ColoursPanel } from "./ColoursPanel";
import { nudgeElement } from "../../../shared/edits/elements";
import { nudgeDelta, nudgeMergeKey } from "./dragModel";
import { ImagesDisclosure } from "./ImagesDisclosure";
import { LayoutPanel } from "./LayoutPanel";
import { PreviewPane } from "./PreviewPane";
import { LAYOUT_ENTRY, ScreenList } from "./ScreenList";
import { ScreenPanel } from "./ScreenPanel";
import { StylesPanel } from "./StylesPanel";
import { elementsOf, screenIds } from "../../../shared/edits/themes";
import { useElementDrag } from "./useElementDrag";

type Panel = "screen" | "colours" | "styles";

/** Controls that use the arrow keys themselves. */
const OWN_KEYS = "input, textarea, select, [role=radiogroup], [role=listbox], [aria-haspopup]";

export function ThemeEditor({ doc }: { doc: ContentDocApi }) {
  const { contract, error } = useContract();
  const [chosenScreen, setScreen] = useState<string | null>(null);
  const [onLayout, setOnLayout] = useState(false);
  const [chosen, setChosen] = useState<number | null>(null);
  const [panel, setPanel] = useState<Panel>("screen");

  const ids = screenIds(doc.value);
  const screen = chosenScreen !== null && ids.includes(chosenScreen) ? chosenScreen : (ids[0] ?? "");
  const selected = chosen !== null && chosen < elementsOf(doc.value, screen).length ? chosen : null;

  const select = (index: number | null) => {
    setChosen(index);
    if (index !== null) {
      setOnLayout(false);
      setPanel("screen");
    }
  };
  const pointer = useElementDrag(doc, screen, select);

  const chooseScreen = (id: string) => {
    pointer.cancel();
    setOnLayout(id === LAYOUT_ENTRY);
    if (id === LAYOUT_ENTRY) setPanel("screen");
    else setScreen(id);
    setChosen(null);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
    if (e.target instanceof Element && e.target.closest(OWN_KEYS)) return;
    if (selected === null) return;
    if (e.key === "Escape") {
      pointer.cancel();
      setChosen(null);
    } else {
      const delta = nudgeDelta(e.key, e.shiftKey);
      if (!delta) return;
      doc.edit((text) => nudgeElement(text, screen, selected, delta), nudgeMergeKey(screen, selected));
    }
    e.preventDefault();
  };

  // Two columns that scroll by themselves where there is room; else one, and the whole editor scrolls.
  // The padding inside each column keeps the cards' borders and feet inside the scrolling box.
  const column = "flex min-w-0 flex-col gap-4 px-[3px] pt-[3px] pb-[9px] @min-[640px]:min-h-0 @min-[640px]:overflow-auto @min-[640px]:[scrollbar-gutter:stable]";
  return (
    <div className="themes-editor @container h-full min-h-0" onKeyDown={onKeyDown}>
      <div className="grid h-full grid-cols-1 content-start gap-3 overflow-auto p-3 @min-[640px]:grid-cols-[minmax(0,1fr)_312px] @min-[640px]:grid-rows-[minmax(0,1fr)] @min-[640px]:content-stretch @min-[640px]:overflow-hidden">
        <div className={column}>
          <ScreenList doc={doc} chosen={onLayout ? LAYOUT_ENTRY : screen} onChoose={chooseScreen} />
          {error && <Notice>Some choices and the sample words are missing: {error}</Notice>}
          <div className="flex-none">
            <SectionCard title="Preview">
              {/* Focusable, so that the arrow keys work after a click on the preview. */}
              <div className="themes-stage" tabIndex={0} aria-label="Screen preview">
                <PreviewPane doc={doc} contract={contract} screen={screen} selected={selected} pointer={pointer} />
              </div>
            </SectionCard>
          </div>
          <ImagesDisclosure doc={doc} />
        </div>
        <div className={column}>
          <Card as="div" className="themes-panel flex-none p-3">
            <Segmented<Panel> label="What to change" value={panel} onChange={setPanel} options={[
              { value: "screen", label: "This screen" }, { value: "colours", label: "Colours" }, { value: "styles", label: "Text styles" }]} />
            {panel === "colours" && <ColoursPanel doc={doc} />}
            {panel === "styles" && <StylesPanel doc={doc} />}
            {panel === "screen" && (onLayout ? <LayoutPanel doc={doc} />
              : <ScreenPanel doc={doc} contract={contract} screen={screen} selected={selected} onSelect={select} />)}
          </Card>
        </div>
      </div>
    </div>
  );
}
