// Runs one command line in this process with its own streams, and reads back what it printed under --json.
import { readFile, stat } from "node:fs/promises";
import { resolve } from "node:path";
import { PassThrough } from "node:stream";
import type { Progress } from "../command";
import type { Caller } from "../context";
import { lineSplitter } from "../../electron/features/engine/processCore";
import { runCli, type CliIo } from "../run";

export interface CallOptions {
  env: CliIo["env"];
  cwd: string;
  registry?: CliIo["registry"];
  stdin: string;
  signal: AbortSignal;
  onProgress(progress: Progress): void;
  /** Warnings the command printed: they belong on the server's own error stream. */
  onStderr(text: string): void;
}

export type Outcome =
  | { ok: true; data: unknown }
  | { ok: false; error: { code: string; message: string; details?: unknown } };

export async function runCommand(argv: readonly string[], o: CallOptions): Promise<Outcome> {
  const stdin = new PassThrough();
  stdin.end(o.stdin);
  const stdout = new PassThrough();
  const stderr = new PassThrough();
  let outcome: Outcome | null = null;
  const lines = lineSplitter((line) => {
    let value: { progress?: Progress; ok?: unknown };
    try { value = JSON.parse(line) as typeof value; } catch { return; }
    if (value?.progress) o.onProgress(value.progress);
    else if (typeof value?.ok === "boolean") outcome = value as Outcome;
  });
  stdout.on("data", (chunk: Buffer) => lines.push(chunk));
  stderr.on("data", (chunk: Buffer) => o.onStderr(String(chunk)));
  const io: CliIo & Caller = { stdin, stdout, stderr, env: o.env, cwd: o.cwd, registry: o.registry, signal: o.signal, mcp: true };
  const code = await runCli(argv, io);
  lines.end();
  return outcome ?? { ok: false, error: { code: "failed", message: `The command ended with code ${code} and no result.` } };
}

const MAX_IMAGES = 12;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/** The pictures a result names: its `file`, or the entries of its `files`, when they are PNG files. */
export function pictureFiles(data: unknown): string[] {
  const { file, files } = (data ?? {}) as { file?: unknown; files?: unknown };
  const named = [file, ...(Array.isArray(files) ? files.map((f: unknown) => (f as { file?: unknown } | null)?.file ?? f) : [])];
  return named.filter((f): f is string => typeof f === "string" && /\.png$/i.test(f)).slice(0, MAX_IMAGES);
}

export async function pictures(data: unknown, cwd: string): Promise<{ type: "image"; data: string; mimeType: "image/png" }[]> {
  const read = await Promise.all(pictureFiles(data).map(async (name) => {
    try {
      const path = resolve(cwd, name);
      if ((await stat(path)).size > MAX_IMAGE_BYTES) return null;
      return { type: "image" as const, data: (await readFile(path)).toString("base64"), mimeType: "image/png" as const };
    } catch {
      return null;   // the result still names the file
    }
  }));
  return read.filter((x) => x !== null);
}
