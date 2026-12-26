/** Loads what a preview needs, for the pet and theme in use or the ones named. */
import { useEffect, useMemo, useState } from "react";
import type { ContentId } from "../../shared/ipc/content";
import { isContentFileName } from "../../shared/ipc/content";
import { parse } from "../../shared/yaml";
import { pendingUrl } from "../content/imageCache";
import { selectedItem, itemsOfKind, type ItemKind } from "../content/items";
import type { ContentDocApi } from "../content/useContentDoc";
import { useContentItems } from "../content/useContentItems";
import { useImageCache } from "../content/useImageCache";
import { useAppEvent } from "../hooks/useAppEvent";
import { errorMessage } from "../utils/errorMessage";
import { artFiles, noticeFontName } from "../../shared/preview/artFiles";
import type { PreviewFonts } from "../../shared/preview/scene";
import type { PreviewImages } from "./useScreenArt";

export interface ContentArtOptions {
  /** An open useContentDoc of a pet or theme: its unsaved text and pictures are shown. */
  doc?: ContentDocApi;
  themeId?: ContentId | null;
  petId?: ContentId | null;
}

/** Spread into ScreenPreview. */
export interface ContentArtProps { theme: unknown; fonts: PreviewFonts; pet: unknown; images: PreviewImages }

const parsed = (text: string): unknown => {
  const result = parse(text);
  if (!result.ok) throw new Error(`line ${result.line}: ${result.message}`);
  return result.value;
};

/** A stored YAML file of an item; read again after content:changed. */
function useStored(id: ContentId | null, file: string | null, generation: number): { value: unknown; problem: string | null } {
  const [state, setState] = useState<{ key: string; value: unknown; problem: string | null }>({ key: "", value: undefined, problem: null });
  const key = `${id}/${file}`;
  useEffect(() => {
    if (!id || file === null) return;
    let live = true;
    const read = file === "" ? window.app.invoke("content:read", id).then((d) => d.text) : window.app.invoke("content:read-other", id, file);
    read.then(parsed).then(
      (value) => { if (live) setState({ key, value, problem: null }); },
      (e: unknown) => { if (live) setState({ key, value: undefined, problem: errorMessage(e) }); },
    );
    return () => { live = false; };
  }, [id, file, key, generation]);
  return state.key === key ? state : { value: undefined, problem: null };
}

export function useContentArt({ doc, themeId, petId }: ContentArtOptions = {}): { props: ContentArtProps | null; problem: string | null } {
  const { items, error } = useContentItems();
  const [generation, setGeneration] = useState(0);
  useAppEvent("content:changed", () => setGeneration((n) => n + 1));
  const cache = useImageCache();

  const idOf = (kind: ItemKind, named?: ContentId | null): ContentId | null =>
    doc?.contentId?.startsWith(`${kind}:`) ? doc.contentId : (named ?? selectedItem(itemsOfKind(items, kind), null)?.id ?? null);
  const theme = idOf("theme", themeId);
  const pet = idOf("pet", petId);
  const open = (id: ContentId | null) => (doc && id === doc.contentId ? doc : null);

  // "" reads the item's own editable document.
  const storedTheme = useStored(theme, open(theme) ? null : "", generation);
  const storedPet = useStored(pet, open(pet) ? null : "", generation);
  const themeValue = open(theme) ? open(theme)?.value : storedTheme.value;
  const petValue = open(pet) ? open(pet)?.value : storedPet.value;
  const noticeName = noticeFontName(themeValue);
  const font = useStored(theme, "font.yaml", generation);
  const notice = useStored(theme, noticeName && isContentFileName(noticeName) ? noticeName : null, generation);

  const files = artFiles(themeValue, font.value, notice.value, petValue);
  const url = (id: ContentId | null, file: string | null): string | undefined => {
    if (!id || !file) return undefined;
    const pending = open(id)?.images[file];
    return pending ? pendingUrl(pending) : cache.get(id, file);
  };
  const sprites = Object.entries(files.themeSprites).map(([name, file]) => [name, url(theme, file)] as const);
  const images = {
    background: url(pet, files.background), petSheet: url(pet, files.petSheet),
    font: url(theme, files.font), noticeFont: url(theme, files.noticeFont),
    themeSprites: Object.fromEntries(sprites.filter((s): s is readonly [string, string] => s[1] !== undefined)),
  };
  const ready = themeValue !== undefined && petValue !== undefined && font.value !== undefined
    && (!noticeName || notice.value !== undefined)
    && images.background && images.petSheet && images.font && images.noticeFont;

  const fonts = useMemo(() => ({ font: font.value, noticeFont: noticeName ? notice.value : undefined }), [font.value, notice.value, noticeName]);
  const problem = error ?? storedTheme.problem ?? storedPet.problem ?? font.problem ?? notice.problem;
  return { props: ready ? { theme: themeValue, fonts, pet: petValue, images: images as PreviewImages } : null, problem };
}
