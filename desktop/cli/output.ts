// Pure: what a result or an error looks like, as JSON and as plain text.
import type { CliError } from "./errors";
import type { Progress } from "./command";

export const okLine = (data: unknown): string => JSON.stringify({ ok: true, data: data ?? null });

export const errorLine = (e: CliError): string =>
  JSON.stringify({ ok: false, error: { code: e.code, message: e.message, ...(e.details === undefined ? {} : { details: e.details }) } });

export const progressLine = (progress: Progress): string => JSON.stringify({ progress });

const ACRONYMS: Readonly<Record<string, string>> = {
  id: "ID", ip: "IP", json: "JSON", ota: "OTA", png: "PNG", sha256: "SHA-256", url: "URL", urls: "URLs", usb: "USB",
};

/** "appVersion" and "app_version" as "App version". */
export function label(key: string): string {
  const words = key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").toLowerCase()
    .split(" ").map((word) => (Object.hasOwn(ACRONYMS, word) ? ACRONYMS[word] : word)).join(" ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const isEmpty = (x: unknown): boolean => (Array.isArray(x) ? x.length === 0 : isObject(x) && Object.keys(x).length === 0);
const isSimple = (x: unknown): boolean => x === null || typeof x !== "object";

function simple(x: unknown): string {
  if (x === null || x === undefined || x === "") return "-";
  return typeof x === "boolean" ? (x ? "yes" : "no") : String(x);
}

/** A cell of a table: lists of simple values are joined. */
const cell = (x: unknown): string => (Array.isArray(x) && x.every(isSimple) ? x.map(simple).join(", ") || "-" : simple(x));
const fitsCell = (x: unknown): boolean => isSimple(x) || (Array.isArray(x) && x.every(isSimple));

/** Columns padded to their widest value; the last one is left ragged. */
export function table(rows: readonly (readonly string[])[]): string[] {
  const widths: number[] = [];
  for (const row of rows) row.forEach((v, i) => { widths[i] = Math.max(widths[i] ?? 0, v.length); });
  return rows.map((row) => row.map((v, i) => (i === row.length - 1 ? v : v.padEnd(widths[i]))).join("  "));
}

function lines(data: unknown): string[] {
  if (isSimple(data)) return [simple(data)];
  if (Array.isArray(data)) {
    if (data.length === 0) return ["Nothing to show."];
    if (data.every(isSimple)) return data.map(simple);
    if (data.every((row) => isObject(row) && Object.values(row).every(fitsCell))) {
      const keys = [...new Set(data.flatMap((row) => Object.keys(row as object)))];
      return table([keys.map(label), ...data.map((row) => keys.map((k) => cell((row as Record<string, unknown>)[k])))]);
    }
    return data.flatMap((item, i) => (i === 0 ? lines(item) : ["", ...lines(item)]));
  }
  // Empty lists and groups are left out: "Warnings: -" says nothing.
  const entries = Object.entries(data as Record<string, unknown>).filter(([, value]) => !isEmpty(value));
  if (entries.length === 0) return ["Nothing to show."];
  return entries.flatMap(([key, value]) =>
    fitsCell(value) ? [`${label(key)}: ${cell(value)}`] : [`${label(key)}:`, ...lines(value).map((l) => (l ? `  ${l}` : l))]);
}

/** The generic human form of a command's data. */
export function renderText(data: unknown): string {
  if (data === undefined || data === null || data === "") return "Done.";
  if (isObject(data) && Object.keys(data).length === 0) return "Done.";
  return lines(data).join("\n");
}

export function progressText(progress: Progress): string {
  if (typeof progress.message === "string") return progress.message;
  return Object.entries(progress).map(([k, v]) => `${label(k)}: ${cell(v)}`).join(", ");
}

// Control characters other than newline and tab: escape sequences that could move the cursor, hide text or
// retitle a terminal. Names and file text come from content packs, which other people make.
const CONTROL = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g;

/** Text made safe to show in a terminal: each control character becomes a visible \xNN. */
export const terminalSafe = (text: string): string =>
  text.replace(CONTROL, (c) => `\\x${c.charCodeAt(0).toString(16).padStart(2, "0")}`);

/**
 * A writer for one of the command's streams. A terminal gets safe text; a pipe or a file gets the bytes as they
 * are, so `content show` redirected to a file is still the file.
 */
export const writerFor = (stream: { write(text: string): unknown; isTTY?: boolean }): ((text: string) => void) =>
  (text) => { stream.write(stream.isTTY ? terminalSafe(text) : text); };
