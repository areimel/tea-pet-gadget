import { Hint } from "../../components/common/Hint";
import type { ContentDocApi } from "../../content";
import { valueIn } from "../../content";
import { AnimationDetails } from "./AnimationDetails";
import { AnimationList } from "./AnimationList";
import { appendFrame } from "../../../shared/edits/petsEdits";
import { readAnimations } from "../../../shared/edits/pets";
import { SheetGrid } from "./SheetGrid";
import type { SheetGridSize } from "./sheetGrid";
import type { LoadedImage } from "./useLoadedImage";

interface Props {
  doc: ContentDocApi;
  sheet: LoadedImage | null;
  grid: SheetGridSize | null;
  selected: string | null;
  onSelect(name: string | null): void;
}

export function AnimationsTab({ doc, sheet, grid, selected, onSelect }: Props) {
  const animations = readAnimations(doc.value);
  const chosen = animations.find((a) => a.name === selected) ?? animations[0] ?? null;
  return (
    <div className="flex flex-wrap items-start gap-6">
      <div className="sticky top-1 min-w-0 flex-[1_1_360px]">
        {sheet && grid
          ? <SheetGrid sheet={sheet} grid={grid} used={chosen?.frames ?? []} disabled={!chosen}
              onPick={(frame) => chosen && doc.edit((t) => appendFrame(t, chosen.name, frame))} />
          : <Hint tone="onGround">The sheet can't be drawn yet. Check the picture and the frame size under Basics.</Hint>}
      </div>
      <div className="flex min-w-0 flex-[1_1_360px] flex-col gap-6">
        <AnimationList doc={doc} animations={animations} selected={chosen?.name ?? null} onSelect={onSelect} />
        {chosen && <AnimationDetails key={`${doc.contentId}/${chosen.name}`} doc={doc} animation={chosen} sheet={sheet}
          grid={grid} scale={valueIn(doc.value, ["sprite", "scale"])} />}
      </div>
    </div>
  );
}
