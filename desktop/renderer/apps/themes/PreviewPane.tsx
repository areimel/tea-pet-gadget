import { useLayoutEffect, useRef, useState } from "react";
import { CANVAS_SIZE } from "@tea-pet/screen";
import { Checkbox } from "../../components/common/Checkbox";
import { Hint } from "../../components/common/Hint";
import { Notice } from "../../components/common/Notice";
import { Segmented } from "../../components/common/Segmented";
import { Spinner } from "../../components/common/Spinner";
import type { Contract } from "../../../shared/ipc/content";
import type { ContentDocApi } from "../../content";
import { useReducedMotion } from "../../hooks/useReducedMotion";
import { ScreenPreview, useContentArt } from "../../preview";
import { withPosition } from "./dragModel";
import { previewHints } from "../../../shared/preview/hintsModel";
import { asMap, elementsOf, pointOf, screenName } from "../../../shared/edits/themes";
import type { useElementDrag } from "./useElementDrag";
import { fitZoom } from "./zoomModel";

const ZOOMS = [1, 2, 3, 4].map((z) => ({ value: z, label: `${z}x` }));

interface Props {
  doc: ContentDocApi;
  contract: Contract | null;
  screen: string;
  selected: number | null;
  pointer: ReturnType<typeof useElementDrag>;
}

/** The zoom follows the stage's width until one is picked. */
function useZoom() {
  const stage = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [picked, setZoom] = useState<number | null>(null);
  useLayoutEffect(() => {
    const element = stage.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setWidth(element.clientWidth));
    observer.observe(element);
    setWidth(element.clientWidth);
    return () => observer.disconnect();
  }, []);
  return { stage, zoom: picked ?? fitZoom(width, CANVAS_SIZE), setZoom };
}

export function PreviewPane({ doc, contract, screen, selected, pointer }: Props) {
  const art = useContentArt({ doc });
  const { stage, zoom, setZoom } = useZoom();
  const reducedMotion = useReducedMotion();
  const [safe, setSafe] = useState(false);
  const [longest, setLongest] = useState(true);
  const { drag } = pointer;
  const theme = drag ? withPosition(art.props?.theme, screen, drag.index, drag.at) : art.props?.theme;
  const at = drag?.at ?? (selected === null ? null : pointOf(asMap(elementsOf(doc.value, screen)[selected])["at"]));
  return (
    <div ref={stage} className="flex min-w-0 flex-col items-center gap-3 text-center">
      <div className="flex flex-wrap items-center justify-center gap-4">
        <Segmented label="Zoom" options={ZOOMS} value={zoom} onChange={setZoom} />
        <Checkbox label="Safe area" checked={safe} onChange={setSafe} />
        <Checkbox label="Longest button words" checked={longest && contract !== null} onChange={setLongest} disabled={!contract} />
      </div>
      {art.props ? (
        // A slim body, so that 2x fits beside the panel in the default window.
        <div className="max-w-full overflow-auto pb-1">
          <ScreenPreview {...art.props} theme={theme} screen={screen} slots={contract?.slotExamples} circle={contract?.circle}
            bezel="slim" still={reducedMotion} safeArea={safe} scale={zoom} hints={previewHints(contract, longest)} selected={selected}
            hovered={drag ? null : pointer.hovered} onPointer={pointer.onPointer} label={`Preview: ${screenName(screen)}`} />
        </div>
      ) : art.problem ? null : <Spinner label="Drawing" />}
      {art.problem && <Notice tone="danger" role="alert" className="text-left">The preview can't be drawn: {art.problem}</Notice>}
      <Hint className="themes-position">{at ? `Selected: ${at[0]} across, ${at[1]} down` : "Click something on the screen to select it."}</Hint>
      <Hint>Drag to move. Arrow keys move 1 pixel, with Shift 8. Escape lets go.</Hint>
    </div>
  );
}
