// content.json: the pet and theme the build uses, and which stock version each edited item was copied from. Pure.
import { isContentId, isContentSlug } from "../../../shared/ipc/content";

export interface ContentState {
  activePet: string | null;                 // folder name
  activeTheme: string | null;
  stockHash: Record<string, string>;        // content id -> hash of the stock files the copy was made from
}

const slug = (x: unknown): string | null => (isContentSlug(x) ? x : null);

/** Anything unreadable or unexpected falls back to the defaults, key by key. */
export function parseState(text: string | null): ContentState {
  let raw: Partial<Record<keyof ContentState, unknown>> = {};
  try {
    const value = JSON.parse(text ?? "{}") as unknown;
    if (typeof value === "object" && value !== null) raw = value;
  } catch { /* defaults */ }
  const hashes = typeof raw.stockHash === "object" && raw.stockHash !== null ? Object.entries(raw.stockHash) : [];
  return {
    activePet: slug(raw.activePet),
    activeTheme: slug(raw.activeTheme),
    stockHash: Object.fromEntries(hashes.filter((e): e is [string, string] => isContentId(e[0]) && typeof e[1] === "string" && /^[0-9a-f]{64}$/.test(e[1]))),
  };
}

export const serializeState = (state: ContentState): string => `${JSON.stringify(state, null, 2)}\n`;
