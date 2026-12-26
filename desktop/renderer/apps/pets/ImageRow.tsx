import { isContentFileName } from "../../../shared/ipc/content";
import type { KeyPath } from "../../../shared/yaml";
import { Button } from "../../components/common/Button";
import { FieldError } from "../../components/common/Field";
import { useFieldError, type ContentDocApi } from "../../content";
import type { LoadedImage } from "./useLoadedImage";

interface Props { doc: ContentDocApi; label: string; path: KeyPath; file: string; image: LoadedImage | null }

/** A picture of the pet with its size and a Replace button. The new one keeps the file's name. */
export function ImageRow({ doc, label, path, file, image }: Props) {
  const error = useFieldError(path);
  const usable = isContentFileName(file);
  return (
    <div className="pets-image">
      <span className="pets-image-thumb">{image && <img src={image.url} alt={label} />}</span>
      <div>
        <h4>{label}</h4>
        <p className="hint">
          {image ? `${image.width} x ${image.height} pixels` : usable ? "Not loaded" : "The file names no usable picture."}
          {usable && doc.images[file] ? " (new, not saved yet)" : ""}
        </p>
        <Button variant="quiet" icon="folder" disabled={!usable} onClick={() => void doc.pickImage(file)}>Replace</Button>
        {error && <FieldError id={`pets-${label}-error`}>{error}</FieldError>}
      </div>
    </div>
  );
}
