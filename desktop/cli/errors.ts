// Errors a command shows to the person, and the exit code each one ends with.
import { isAbsolute, relative, sep } from "node:path";
import { errorMessage } from "../shared/errorMessage";

export const EXIT = { ok: 0, failed: 1, usage: 2, notValid: 3, busy: 4, cancelled: 130 } as const;

export class CliError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly exitCode: number = EXIT.failed,
    /** Extra plain data shown with the error, such as the validators' messages. */
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "CliError";
  }
}

export const usageError = (message: string): CliError => new CliError("usage", message, EXIT.usage);
export const failed = (message: string, details?: unknown): CliError => new CliError("failed", message, EXIT.failed, details);
export const notFound = (message: string): CliError => new CliError("not_found", message, EXIT.failed);
export const notValid = (message: string, details?: unknown): CliError => new CliError("not_valid", message, EXIT.notValid, details);
export const busy = (message: string): CliError => new CliError("busy", message, EXIT.busy);
export const cancelled = (message = "Cancelled"): CliError => new CliError("cancelled", message, EXIT.cancelled);

// A cancel normally ends a command with "Cancelled", which says that nothing was done. A command that had
// already saved its change marks its signal here, and run.ts then reports the result it returns.
const savedBeforeCancel = new WeakSet<AbortSignal>();
export const reportDespiteCancel = (signal: AbortSignal): void => { savedBeforeCancel.add(signal); };
export const reportsDespiteCancel = (signal: AbortSignal): boolean => savedBeforeCancel.has(signal);

const within = (folder: string, path: string): boolean => {
  const to = relative(folder, path);
  return to !== ".." && !to.startsWith(`..${sep}`) && !isAbsolute(to);
};

/** A file system error in plain words, or null for anything else. The raw text shows with --verbose. */
function fileMessage(e: unknown, dataDir: string | undefined): string | null {
  const { code, path, syscall } = (e ?? {}) as { code?: unknown; path?: unknown; syscall?: unknown };
  if (typeof code !== "string" || typeof syscall !== "string") return null;
  const name = typeof path === "string" ? path : undefined;
  if (syscall.startsWith("spawn")) return code === "ENOENT" ? `The program ${name ?? ""} could not be found.` : null;
  const what = name ?? "a file";
  // The data folder itself, something in it, or a folder that had to be made on the way to it.
  const data = dataDir !== undefined && name !== undefined && (within(dataDir, name) || within(name, dataDir));
  switch (code) {
    case "EACCES": case "EPERM": case "EROFS":
      return data ? `The data folder ${dataDir} cannot be written to.` : `There is no permission to use ${what}.`;
    case "ENOSPC": return `The disk is full, so ${what} could not be written.`;
    case "ENOENT": return `There is no file or folder at ${what}.`;
    case "ENOTDIR": return `${what} cannot be used: part of its path is a file, not a folder.`;
    case "EISDIR": return `${what} is a folder, not a file.`;
    default: return null;
  }
}

const CLOSED = /[.!?…]["')]*$/;

function asCliError(e: unknown, dataDir: string | undefined): CliError {
  if (e instanceof CliError) return e;
  if ((e as { code?: unknown } | null)?.code === "busy") return busy(errorMessage(e));
  return failed(fileMessage(e, dataDir) ?? errorMessage(e));
}

/**
 * Any caught value as a CliError, its message ending as a sentence does (the engine's own often do not).
 * The engine's busy error is recognised by its `code`.
 */
export function toCliError(e: unknown, dataDir?: string): CliError {
  const known = asCliError(e, dataDir);
  if (!known.message || CLOSED.test(known.message)) return known;
  return new CliError(known.code, `${known.message}.`, known.exitCode, known.details);
}
