import { app, dialog } from "electron";
import { readFile, stat } from "node:fs/promises";
import { basename, extname } from "node:path";
import { isContentFileName, isContentId, isContentSlug, type PickedPng } from "../../shared/ipc/content";
import { duplicateContent, resetContent, setActiveContent, writeContent } from "../features/engine/contentEdit";
import { MAX_IMAGE_BYTES, checkPng, pngFileName } from "../features/engine/contentRules";
import { exportPack, importPack } from "../features/engine/packStore";
import { PACK_LIMITS, readPack } from "../features/engine/packZip";
import { readContract } from "../features/engine/source";
import { writeFileAtomic } from "../features/engine/sourceFs";
import { validateContent } from "../features/engine/validate";
import { contentStore, sourceDir } from "../features/engine/workspace";
import { confirmReplace, pickOpenFile, pickSaveFile } from "../features/files";
import { readBaseline } from "../features/flash/installRecord";
import { getWindow } from "../window";
import { emit, handle } from "./handle";
import { v } from "./validate";

const MAX_TEXT = 1_000_000;
const MAX_IMAGES = 32;
const id = v.is(isContentId, "a content id");
const slug = v.is(isContentSlug, "a pet or theme folder name");
const fileName = v.is(isContentFileName, "a document or image name");
const image = v.object({ name: fileName, data: v.bytes(MAX_IMAGE_BYTES) });
const ZIP = [{ name: "Content pack", extensions: ["zip"] }];

async function readCapped(path: string, max: number, what: string): Promise<Uint8Array> {
  const info = await stat(path);
  if (!info.isFile() || info.size > max) throw new Error(`That ${what} is too large`);
  return new Uint8Array(await readFile(path));
}

async function pickPng(): Promise<PickedPng | null> {
  const path = await pickOpenFile({ title: "Choose a picture", filters: [{ name: "PNG picture", extensions: ["png"] }] });
  if (!path) return null;
  const data = await readCapped(path, MAX_IMAGE_BYTES, "picture");
  const name = pngFileName(basename(path));
  return { name, data, ...checkPng(basename(path), data) };
}

async function exportContent(): Promise<{ saved: boolean }> {
  const picked = await pickSaveFile({ title: "Export your content", defaultName: "tea-pet-content.zip", filters: ZIP });
  if (!picked) return { saved: false };
  const path = extname(picked).toLowerCase() === ".zip" ? picked : `${picked}.zip`;
  if (path !== picked && !(await confirmReplace(path))) return { saved: false };
  await writeFileAtomic(path, await exportPack(contentStore()));
  return { saved: true };
}

async function confirmImport(names: string[]): Promise<boolean> {
  const opts = {
    type: "warning" as const, buttons: ["Replace", "Cancel"], defaultId: 1, cancelId: 1,
    message: "Replace your own versions?",
    detail: `This pack also holds: ${names.join(", ")}. Importing it replaces what you have. You cannot undo this.`,
    title: app.getName(),
  };
  const win = getWindow();
  const r = win ? await dialog.showMessageBox(win, opts) : await dialog.showMessageBox(opts);
  return r.response === 0;
}

async function importContent() {
  const path = await pickOpenFile({ title: "Import content", filters: ZIP });
  if (!path) return { imported: false, items: [] };
  const pack = readPack(await readCapped(path, PACK_LIMITS.zipBytes, "pack"));
  const items = await importPack(contentStore(), pack, confirmImport);
  return items ? { imported: true, items } : { imported: false, items: [] };
}

export function register(): void {
  contentStore().onChange((items) => {
    emit("content:changed", items);
    emit("content:baseline-changed");
  });
  handle("content:baseline", v.none, readBaseline);
  handle("content:list", v.none, () => contentStore().list());
  handle("content:read", v.args(id), (i) => contentStore().read(i));
  handle("content:read-other", v.args(id, fileName), (i, name) => contentStore().readOther(i, name));
  handle("content:read-image", v.args(id, fileName), (i, name) => contentStore().readImage(i, name));
  handle("content:write", v.args(id, v.string({ max: MAX_TEXT }), v.string({ max: 200 }), v.array(image, MAX_IMAGES)),
    (i, text, revision, images) => writeContent(contentStore(), i, text, revision, images));
  handle("content:pick-png", v.none, pickPng);
  handle("content:duplicate", v.args(id, slug), (i, newSlug) => duplicateContent(contentStore(), i, newSlug));
  handle("content:reset", v.args(id), (i) => resetContent(contentStore(), i));
  handle("content:set-active", v.args(id), (i) => setActiveContent(contentStore(), i));
  handle("content:validate", v.none, validateContent);
  handle("content:contract", v.none, () => readContract(sourceDir()));
  handle("content:export", v.none, exportContent);
  handle("content:import", v.none, importContent);
}
