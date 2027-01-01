import { isContentFileName } from "../../../shared/ipc/content";
import type { KeyPath } from "../../../shared/yaml";
import { Button } from "../../components/common/Button";
import { FieldError } from "../../components/common/Field";
import { Hint } from "../../components/common/Hint";
import { useFieldError, type ContentDocApi } from "../../content";
import type { LoadedImage } from "./useLoadedImage";

interface Props { doc: ContentDocApi; label: string; path: KeyPath; file: string; image: LoadedImage | null }

/** A picture of the pet with its size and a Replace button. The new one keeps the file's name. */
export function ImageRow({ doc, label, path, file, image }: Props) {
  const error = useFieldError(path);
  const usable = isContentFileName(file);
  return (
    <div className="flex items-start gap-4">
      <span className="grid size-32 flex-none place-items-center overflow-hidden bg-sand p-1">
        {image && <img className="pixelated size-full object-contain" src={image.url} alt={label} />}
      </span>
      <div className="flex min-w-0 flex-col items-start gap-1.5">
        <h3 className="text-lg">{label}</h3>
        <Hint>
          {image ? `${image.width} x ${image.height} pixels` : usable ? "Not loaded" : "The file names no usable picture."}
          {usable && doc.images[file] ? " (new, not saved yet)" : ""}
        </Hint>
        <Button variant="quiet" icon="folder" disabled={!usable} onClick={() => void doc.pickImage(file)}>Replace</Button>
        {error && <FieldError id={`pets-${label}-error`}>{error}</FieldError>}
      </div>
    </div>
  );
}
