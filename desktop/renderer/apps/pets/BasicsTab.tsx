import { FieldError } from "../../components/common/Field";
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
    <div className="pets-basics">
      <YamlTextField doc={doc} path={["name"]} label="Name" />
      <ImageRow doc={doc} label="Sprite sheet" path={["sprite", "sheet"]} file={files.sheet} image={sheet} />
      <div className="pets-numbers">
        <YamlNumberField doc={doc} path={["sprite", "frame", 0]} label="Frame width" />
        <YamlNumberField doc={doc} path={["sprite", "frame", 1]} label="Frame height" />
        <YamlNumberField doc={doc} path={["sprite", "scale"]} label="Size on screen (times)" />
      </div>
      {frameError && <FieldError id="pets-frame-error">{frameError}</FieldError>}
      {grid && <p className="hint">The sheet holds {grid.columns} frames across and {grid.rows} down ({grid.count} in all).</p>}
      <ImageRow doc={doc} label="Background" path={["background"]} file={files.background} image={background} />
      <CreditNote item={doc.item} />
    </div>
  );
}
