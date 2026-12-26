// All-or-nothing changes to the user's content folder: everything is staged first, the old copies are moved aside,
// and a journal lets a later start undo a change that was cut off half way.
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, readdir, rename, rm } from "node:fs/promises";
import { dirname, join } from "node:path";
import { insideRoot, writeFileAtomic } from "./sourceFs";

export const TXN_DIR = ".tmp";
const JOURNAL = "plan.json";

/** `files`: the whole new content of `rel` (a folder: name -> data; a file: one entry named ""). null removes it. */
export interface Change { rel: string; files: ReadonlyMap<string, Uint8Array | string> | null }
interface Entry { rel: string; existed: boolean }

async function rollback(root: string, txn: string, entries: Entry[]): Promise<void> {
  for (const { rel, existed } of entries) {
    const target = insideRoot(root, rel);
    const old = insideRoot(join(txn, "old"), rel);
    if (existsSync(old)) {
      await rm(target, { recursive: true, force: true });
      await mkdir(dirname(target), { recursive: true });
      await rename(old, target);
    } else if (!existed) {
      await rm(target, { recursive: true, force: true });
    }
  }
}

async function move(from: string, to: string): Promise<void> {
  await mkdir(dirname(to), { recursive: true });
  await rename(from, to);
}

export async function applyChanges(root: string, changes: readonly Change[]): Promise<void> {
  const txn = join(root, TXN_DIR, randomBytes(8).toString("hex"));
  const entries: Entry[] = changes.map((c) => ({ rel: c.rel, existed: existsSync(insideRoot(root, c.rel)) }));
  try {
    for (const { rel, files } of changes) {
      if (!files) continue;
      const staged = insideRoot(join(txn, "new"), rel);
      for (const [name, data] of files) await writeFileAtomic(name === "" ? staged : insideRoot(staged, name), data);
    }
    await writeFileAtomic(join(txn, JOURNAL), JSON.stringify(entries));
    try {
      for (const [i, { rel, files }] of changes.entries()) {
        const target = insideRoot(root, rel);
        if (entries[i]?.existed) await move(target, insideRoot(join(txn, "old"), rel));
        if (files) await move(insideRoot(join(txn, "new"), rel), target);
      }
    } catch (e) {
      await rollback(root, txn, entries);
      throw e;
    }
    await rm(join(txn, JOURNAL), { force: true });   // the commit point
  } finally {
    // A journal still here means the rollback failed too: keep the folder for the next start.
    if (!existsSync(join(txn, JOURNAL))) await rm(txn, { recursive: true, force: true });
  }
}

/** Undoes whatever an earlier run left unfinished. Only while holding the content lock: else it is not unfinished. */
export async function recoverChanges(root: string): Promise<void> {
  const names = await readdir(join(root, TXN_DIR)).catch(() => []);
  for (const name of names) {
    const txn = join(root, TXN_DIR, name);
    const journal = await readFile(join(txn, JOURNAL), "utf8").catch(() => null);
    if (journal !== null) await rollback(root, txn, JSON.parse(journal) as Entry[]);
    await rm(txn, { recursive: true, force: true });
  }
}
