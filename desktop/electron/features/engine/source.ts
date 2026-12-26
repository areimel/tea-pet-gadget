// The firmware source shipped inside the app (scripts/bundle-source.mjs writes it). Read-only; no electron import.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Contract } from "../../../shared/ipc/content";
import { walkFiles } from "./sourceFs";

/** Written by the bundler next to the source; neither belongs in a build tree. */
export const BUNDLE_METADATA: readonly string[] = ["source.json", "contract.json"];

export interface SourceInfo { version: string; commit: string }

async function readJson(dir: string, name: string): Promise<unknown> {
  try {
    return JSON.parse(await readFile(join(dir, name), "utf8")) as unknown;
  } catch {
    throw new Error("The firmware source inside the app is missing or damaged. Reinstall the app.");
  }
}

export async function readSourceInfo(dir: string): Promise<SourceInfo> {
  const value = (await readJson(dir, "source.json")) as Partial<SourceInfo> | null;
  if (typeof value?.version !== "string" || typeof value.commit !== "string") throw new Error("The firmware source inside the app is damaged.");
  return { version: value.version, commit: value.commit };
}

/** As scripts/print_contract.py printed it; that script owns the shape. */
export const readContract = async (dir: string): Promise<Contract> => (await readJson(dir, "contract.json")) as Contract;

export async function listSourceFiles(dir: string): Promise<string[]> {
  const files = (await walkFiles(dir)).filter((f) => !BUNDLE_METADATA.includes(f));
  if (files.length === 0) throw new Error("The firmware source inside the app is missing. Reinstall the app.");
  return files;
}
