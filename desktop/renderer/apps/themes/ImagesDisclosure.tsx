import type { ContentDocApi } from "../../content";
import { spriteFiles } from "../../../shared/edits/themes";

/** The theme's pictures, to look at only. */
export function ImagesDisclosure({ doc }: { doc: ContentDocApi }) {
  const sprites = spriteFiles(doc.value);
  const used = new Set(sprites.map(([, file]) => file));
  const others = (doc.item?.images ?? []).filter((file) => !used.has(file)).map((file): [string, string] => [file, file]);
  return (
    <details className="themes-images">
      <summary>Images</summary>
      <p className="hint">Pictures and fonts can't be changed here yet.</p>
      <ul>
        {[...sprites, ...others].map(([name, file]) => (
          <li key={name}>
            <img src={doc.imageUrl(file)} alt="" />
            <span>{name}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}
