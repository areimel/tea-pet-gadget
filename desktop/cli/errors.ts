// Errors a command shows to the person, and the exit code each one ends with.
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

/** Any caught value as a CliError. The engine's busy error is recognised by its `code`. */
export function toCliError(e: unknown): CliError {
  if (e instanceof CliError) return e;
  if ((e as { code?: unknown } | null)?.code === "busy") return busy(errorMessage(e));
  return failed(errorMessage(e));
}
