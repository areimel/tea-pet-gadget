// What a preview is drawn from: the person's own theme and pet, read from the content store.
import type { ContentId, ContentItem } from "../../shared/ipc/content";
import { artFiles, noticeFontName } from "../../shared/preview/artFiles";
import { errorMessage } from "../../shared/errorMessage";
import { documentValue, fileValue, resolveItem } from "../commands/editing";
import type { CommandContext } from "../command";
import { noSuch, slugOfId, store } from "../doc";
import { notValid, toCliError } from "../errors";

type Store = Awaited<ReturnType<typeof store>>;

export interface Theme { id: ContentId; slug: string; value: unknown }

/** The pet or theme named, or else the one in use. */
export async function chooseItem(ctx: CommandContext, kind: "pet" | "theme"): Promise<{ id: ContentId; items: ContentItem[] }> {
  const typed = ctx.flags.string(kind);
  const items = await (await store(ctx)).list();
  if (typed !== undefined) return { id: (await resolveItem(ctx, kind, typed)).id, items };
  const ofKind = items.filter((i) => i.id.startsWith(`${kind}:`));
  const used = ofKind.find((i) => i.active);
  if (!used) throw noSuch(kind, "in use", ofKind.map((i) => slugOfId(i.id)));
  return { id: used.id, items };
}

/** A file that cannot be opened is a mistake in the content; a store that is busy stays busy. */
const unopened = (what: string) => (e: unknown): never => {
  if (toCliError(e).code === "busy") throw e;
  throw notValid(`${what} cannot be opened: ${errorMessage(e)}`);
};

const readYaml = async (content: Store, id: ContentId, file: string): Promise<unknown> =>
  fileValue(id, file, await content.readOther(id, file).catch(unopened(`${file} of ${id}`)));

export async function readTheme(ctx: CommandContext): Promise<Theme> {
  const { id } = await chooseItem(ctx, "theme");
  const content = await store(ctx);
  return { id, slug: slugOfId(id), value: documentValue(id, (await content.read(id)).text) };
}

export interface Scene {
  theme: Theme;
  pet: { id: ContentId; slug: string; value: unknown };
  fonts: { font: unknown; noticeFont?: unknown };
  /** The PNG bytes of every picture a screen may use. */
  pictures: {
    background: Uint8Array; sprites: Uint8Array; font: Uint8Array; noticeFont: Uint8Array;
    themeSprites: Record<string, Uint8Array>;
  };
}

export async function readScene(ctx: CommandContext, theme: Theme): Promise<Scene> {
  const content = await store(ctx);
  const { id } = await chooseItem(ctx, "pet");
  const pet = { id, slug: slugOfId(id), value: documentValue(id, (await content.read(id)).text) };
  const notice = noticeFontName(theme.value);
  const fonts = {
    font: await readYaml(content, theme.id, "font.yaml"),
    noticeFont: notice ? await readYaml(content, theme.id, notice) : undefined,
  };
  const files = artFiles(theme.value, fonts.font, fonts.noticeFont, pet.value);

  const picture = async (item: ContentId, file: string | null, what: string): Promise<Uint8Array> => {
    if (!file) throw notValid(`${item} does not say which picture is its ${what}.`);
    return content.readImage(item, file).catch(unopened(`The ${what} picture ${file} of ${item}`));
  };
  const themeSprites: Record<string, Uint8Array> = {};
  for (const [name, file] of Object.entries(files.themeSprites)) themeSprites[name] = await picture(theme.id, file, `'${name}'`);

  return {
    theme, pet, fonts,
    pictures: {
      background: await picture(pet.id, files.background, "background"),
      sprites: await picture(pet.id, files.petSheet, "sprite sheet"),
      font: await picture(theme.id, files.font, "font"),
      noticeFont: await picture(theme.id, files.noticeFont, "small font"),
      themeSprites,
    },
  };
}
