import { Card } from "../../components/common/Card";
import { Hint } from "../../components/common/Hint";
import type { ContentDocApi } from "../../content";
import { spriteFiles } from "../../../shared/edits/themes";

/** The theme's pictures, to look at only. */
export function ImagesDisclosure({ doc }: { doc: ContentDocApi }) {
  const sprites = spriteFiles(doc.value);
  const used = new Set(sprites.map(([, file]) => file));
  const others = (doc.item?.images ?? []).filter((file) => !used.has(file)).map((file): [string, string] => [file, file]);
  return (
    <Card as="div" className="flex-none">
      <details>
        <summary className="cursor-pointer font-display text-2xl">Images</summary>
        <Hint className="mt-2">Pictures and fonts can't be changed here yet.</Hint>
        <ul className="mt-2 grid list-none gap-2 p-0 text-sm font-semibold">
          {[...sprites, ...others].map(([name, file]) => (
            <li key={name} className="flex min-w-0 items-center gap-2 wrap-anywhere">
              <img className="pixelated max-h-12 max-w-20" src={doc.imageUrl(file)} alt="" />
              <span>{name}</span>
            </li>
          ))}
        </ul>
      </details>
    </Card>
  );
}
