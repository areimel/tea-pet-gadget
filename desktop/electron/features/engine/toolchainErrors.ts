// Why an install failed, as a plain sentence. Raw program output goes to the log, never to the page.
import { DownloadError } from "../downloadError";

export type FailureKind = "offline" | "disk" | "check" | "step" | "unsupported";

export const FAILURE_MESSAGES: Record<FailureKind, string> = {
  offline: "Could not download. Check your internet connection and try again.",
  disk: "There is not enough free disk space, or the app's folder cannot be written. Free some space and try again.",
  check: "A download did not pass its safety check. Try again later.",
  step: "A setup step did not finish. Try again, or use Repair.",
  unsupported: "This kind of computer is not supported yet.",
};

export class ToolchainFailure extends Error {
  constructor(public kind: FailureKind, detail?: string) {
    super(detail ?? FAILURE_MESSAGES[kind]);
    this.name = "ToolchainFailure";
  }
}

const DISK = /no space left on device|ENOSPC|errno 28|not enough space on the disk|disk quota exceeded/i;
const OFFLINE = /ENOTFOUND|getaddrinfo|name resolution|could not resolve|failed to resolve|network is unreachable|failed to establish a new connection|connection ?error|connection (refused|reset|timed out)|read ?timed? ?out|HTTPClientError|internet connection/i;

/** What a failed program's last output lines say about why. */
export function kindFromOutput(lines: readonly string[]): FailureKind {
  const text = lines.join("\n");
  return DISK.test(text) ? "disk" : OFFLINE.test(text) ? "offline" : "step";
}

export function failureKind(e: unknown): FailureKind {
  if (e instanceof ToolchainFailure) return e.kind;
  if (e instanceof DownloadError) {
    if (e.kind === "write") return "disk";
    return e.kind === "offline" || e.kind === "timeout" || e.kind === "http" ? "offline" : "check";
  }
  const code = (e as { code?: unknown } | null)?.code;
  return code === "ENOSPC" || code === "EDQUOT" ? "disk" : "step";
}
