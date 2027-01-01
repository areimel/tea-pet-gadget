import { FieldError } from "../../components/common/Field";
import { Hint } from "../../components/common/Hint";
import { SectionCard } from "../../components/common/SectionCard";
import { useFieldError, YamlNumberField, YamlTextField, type ContentDocApi } from "../../content";
import { CreditNote } from "./CreditNote";
import { ImageRow } from "./ImageRow";
import { readImages } from "../../../shared/edits/pets";
import type { SheetGridSize } from "./sheetGrid";
import type { LoadedImage } from "./useLoadedImage";

interface Props { doc: ContentDocApi; sheet: LoadedImage | null; background: LoadedImage | null; grid: SheetGridSize | null }

export function BasicsTab({ doc, sheet, background, grid }: Props) {
  const files = readImages(doc.value);
  // "The sheet is not a multiple of the frame" is about the pair, not one box.
  const frameError = useFieldError(["sprite", "frame"]);
  return (
    <div className="flex flex-wrap items-start gap-6">
      <div className="max-w-[640px] min-w-0 flex-[2_1_420px]">
        <SectionCard title="Pet and pictures">
          <div className="flex flex-col gap-4">
            <YamlTextField doc={doc} path={["name"]} label="Name" />
            <ImageRow doc={doc} label="Sprite sheet" path={["sprite", "sheet"]} file={files.sheet} image={sheet} />
            <div className="flex flex-wrap items-start gap-4">
              <YamlNumberField doc={doc} path={["sprite", "frame", 0]} label="Frame width" step={1} />
              <YamlNumberField doc={doc} path={["sprite", "frame", 1]} label="Frame height" step={1} />
              <YamlNumberField doc={doc} path={["sprite", "scale"]} label="Size on screen (times)" step={1} />
            </div>
            {frameError && <FieldError id="pets-frame-error">{frameError}</FieldError>}
            {grid && <Hint>The sheet holds {grid.columns} frames across and {grid.rows} down ({grid.count} in all).</Hint>}
            <ImageRow doc={doc} label="Background" path={["background"]} file={files.background} image={background} />
          </div>
        </SectionCard>
      </div>
      <div className="max-w-[480px] min-w-0 flex-[1_1_300px]">
        <CreditNote item={doc.item} />
      </div>
    </div>
  );
}
