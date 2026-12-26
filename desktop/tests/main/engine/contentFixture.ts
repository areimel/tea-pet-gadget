// A tiny firmware source and an empty user folder in a temp dir.
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { ContentStore } from "../../../electron/features/engine/contentStore";

export const png = (width = 2, height = 3): Uint8Array => {
  const data = new Uint8Array(33);
  data.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const view = new DataView(data.buffer);
  view.setUint32(8, 13);
  data.set([0x49, 0x48, 0x44, 0x52], 12);
  view.setUint32(16, width);
  view.setUint32(20, height);
  return data;
};

export const CONFIG = "# keep me\nupdates:\n  enabled: true\n  url: https://example.test/fw\nui:\n  theme: sprout\n";
export const SOURCE: Record<string, string | Uint8Array> = {
  "config.yaml": CONFIG,
  "teas.yaml": "# teas\nteas: []\n",
  "title-sequence.yaml": "cards: []\n",
  "title/logo.png": png(),
  "CREDITS.md": "credits\n",
  "pets/sprout/pet.yaml": "name: Sprout   # shown\n",
  "pets/sprout/sprites.png": png(),
  "pets/sprout/CREDITS.md": "art\n",
  "ui/themes/sprout/theme.yaml": "name: Sprout\n",
  "ui/themes/sprout/font.yaml": "sheet: font.png\n",
  "src/main.cpp": "int main(){}\n",
  "source.json": "{}",
  "contract.json": "{}",
};

export async function writeFiles(root: string, files: Record<string, string | Uint8Array>): Promise<void> {
  for (const [path, data] of Object.entries(files)) {
    await mkdir(dirname(join(root, path)), { recursive: true });
    await writeFile(join(root, path), data);
  }
}

export async function fixture(): Promise<{ store: ContentStore; root: string; source: string; content: string; done: () => Promise<void> }> {
  const root = await mkdtemp(join(tmpdir(), "teapet-"));
  const source = join(root, "source");
  const content = join(root, "content");
  await writeFiles(source, SOURCE);
  return { store: new ContentStore(source, content), root, source, content, done: () => rm(root, { recursive: true, force: true }) };
}
