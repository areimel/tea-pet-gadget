export type DownloadErrorKind = "offline" | "timeout" | "http" | "blocked" | "tooLarge" | "noChecksum" | "mismatch" | "write";
export type DownloadMessages = Record<DownloadErrorKind, string>;

/** Fixed sentences: never a raw message or a path. */
export const GENERIC_DOWNLOAD_MESSAGES: DownloadMessages = {
  offline: "Could not reach the download server",
  timeout: "The download timed out",
  http: "The download server refused the request",
  blocked: "That download address is not allowed",
  tooLarge: "The download is too large",
  noChecksum: "There is no checksum for this download",
  mismatch: "The download did not match its checksum",
  write: "Could not write the downloaded file",
};

/** Every failure a download's caller can see, apart from a cancel. */
export class DownloadError extends Error {
  constructor(public kind: DownloadErrorKind, messages: DownloadMessages = GENERIC_DOWNLOAD_MESSAGES) {
    super(messages[kind]);
    this.name = "DownloadError";
  }
}
