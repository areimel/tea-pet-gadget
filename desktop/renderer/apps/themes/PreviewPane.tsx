import { useState } from "react";
import { Checkbox } from "../../components/common/Checkbox";
import { Segmented } from "../../components/common/Segmented";
import { Spinner } from "../../components/common/Spinner";
import type { Contract } from "../../../shared/ipc/content";
import type { ContentDocApi } from "../../content";
import { ScreenPreview, useContentArt } from "../../preview";
import { withPosition } from "./dragModel";
import { previewHints } from "../../../shared/preview/hintsModel";
import { asMap, elementsOf, pointOf, screenName } from "../../../shared/edits/themes";
import type { useElementDrag } from "./useElementDrag";

const ZOOMS = [1, 2, 3, 4].map((z) => ({ value: z, label: `${z}x` }));

interface Props {
  doc: ContentDocApi;
  contract: Contract | null;
  screen: string;
  selected: number | null;
  pointer: ReturnType<typeof useElementDrag>;
}

export function PreviewPane({ doc, contract, screen, selected, pointer }: Props) {
  const art = useContentArt({ doc });
  const [zoom, setZoom] = useState(() => (window.innerWidth < 1000 ? 1 : 2));   // 1x fits a small window
  const [safe, setSafe] = useState(false);
  const [longest, setLongest] = useState(true);
  const { drag } = pointer;
  const theme = drag ? withPosition(art.props?.theme, screen, drag.index, drag.at) : art.props?.theme;
  const at = drag?.at ?? (selected === null ? null : pointOf(asMap(elementsOf(doc.value, screen)[selected])["at"]));
  return (
    <div className="themes-preview">
      <div className="themes-preview-tools">
        <Segmented label="Zoom" options={ZOOMS} value={zoom} onChange={setZoom} />
        <Checkbox label="Safe area" checked={safe} onChange={setSafe} />
        <Checkbox label="Longest button words" checked={longest && contract !== null} onChange={setLongest} disabled={!contract} />
      </div>
      {art.props ? (
        <ScreenPreview {...art.props} theme={theme} screen={screen} slots={contract?.slotExamples} circle={contract?.circle}
          bezel safeArea={safe} scale={zoom} hints={previewHints(contract, longest)} selected={selected}
          hovered={drag ? null : pointer.hovered} onPointer={pointer.onPointer} label={`Preview: ${screenName(screen)}`} />
      ) : art.problem ? null : <Spinner label="Drawing" />}
      {art.problem && <p className="hint" role="alert">The preview can't be drawn: {art.problem}</p>}
      <p className="hint themes-position">{at ? `Selected: ${at[0]} across, ${at[1]} down` : "Click something on the screen to select it."}</p>
      <p className="hint">Drag to move. Arrow keys move 1 pixel, with Shift 8. Escape lets go.</p>
    </div>
  );
}
