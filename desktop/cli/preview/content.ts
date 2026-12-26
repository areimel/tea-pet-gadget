// What a preview is drawn from: the person's own theme and pet, read from the content store.
import type { ContentId, ContentItem } from "../../shared/ipc/content";
import { artFiles, noticeFontName } from "../../shared/preview/artFiles";
import { asMap, elementsOf } from "../../shared/edits/themes";
import { errorMessage } from "../../shared/errorMessage";
import { parse } from "../../shared/yaml";
import type { CommandContext } from "../command";
import { contentId, store } from "../doc";
import { notFound, notValid } from "../errors";

type Store = Awaited<ReturnType<typeof store>>;

export interface Theme { id: ContentId; slug: string; value: unknown }

const slug = (id: ContentId): string => id.slice(id.indexOf(":") + 1);

/** The pet or theme named, or else the one in use. */
export async function chooseItem(ctx: CommandContext, kind: "pet" | "theme"): Promise<{ id: ContentId; items: ContentItem[] }> {
  const typed = ctx.flags.string(kind);
  const id = typed === undefined ? null : contentId(typed, kind);
  const items = await (await store(ctx)).list();
  const found = items.find((i) => (id === null ? i.id.startsWith(`${kind}:`) && i.active : i.id === id));
  if (!found) {
    const have = items.filter((i) => i.id.startsWith(`${kind}:`)).map((i) => slug(i.id));
    throw notFound(`There is no ${id ?? kind}. You have: ${have.join(", ") || "none"}.`);
  }
  return { id: found.id, items };
}

function parsed(id: ContentId, file: string, text: string): unknown {
  const result = parse(text);
  if (!result.ok) throw notValid(`${file} of ${id} cannot be read: line ${result.line}: ${result.message}`);
  return result.value;
}

const readYaml = async (content: Store, id: ContentId, file: string): Promise<unknown> =>
  parsed(id, file, await content.readOther(id, file).catch((e: unknown) => {
    throw notValid(`${file} of ${id} cannot be opened: ${errorMessage(e)}`);
  }));

export async function readTheme(ctx: CommandContext): Promise<Theme> {
  const { id } = await chooseItem(ctx, "theme");
  const content = await store(ctx);
  return { id, slug: slug(id), value: parsed(id, "theme.yaml", (await content.read(id)).text) };
}

export const showsPet = (theme: unknown, screen: string): boolean =>
  elementsOf(theme, screen).some((element) => asMap(element)["type"] === "pet");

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
  const pet = { id, slug: slug(id), value: parsed(id, "pet.yaml", (await content.read(id)).text) };
  const notice = noticeFontName(theme.value);
  const fonts = {
    font: await readYaml(content, theme.id, "font.yaml"),
    noticeFont: notice ? await readYaml(content, theme.id, notice) : undefined,
  };
  const files = artFiles(theme.value, fonts.font, fonts.noticeFont, pet.value);

  const picture = async (item: ContentId, file: string | null, what: string): Promise<Uint8Array> => {
    if (!file) throw notValid(`${item} does not say which picture is its ${what}.`);
    return content.readImage(item, file).catch((e: unknown) => {
      throw notValid(`The ${what} picture ${file} of ${item} cannot be opened: ${errorMessage(e)}`);
    });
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
