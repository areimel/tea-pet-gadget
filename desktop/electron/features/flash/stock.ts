// Fetches the published firmware: index.json, then its four parts, all verified in memory. The download is injected.
import { DownloadError, GENERIC_DOWNLOAD_MESSAGES, type BytesOptions, type DownloadMessages, type DownloadedBytes } from "../downloadCore";
import type { StockProgress } from "../../../shared/ipc/flash";
import { MAX_INDEX_BYTES, describeIndex, verifyParts, type VerifiedSet } from "./verifyImageSet";

const MESSAGES: DownloadMessages = {
  ...GENERIC_DOWNLOAD_MESSAGES,
  offline: "Could not reach the firmware site. Check your internet connection and try again.",
  timeout: "The firmware download took too long. Try again.",
  http: "The firmware site has no firmware to give right now. Try again later.",
  mismatch: "The firmware download was damaged. Try again.",
  tooLarge: "The firmware download was larger than it should be.",
};

export interface StockDeps {
  download(options: BytesOptions): Promise<DownloadedBytes>;
  /** updates.url: the folder holding index.json. */
  updatesUrl: string;
  boardId: string;
  onProgress?(progress: StockProgress): void;
}

export async function fetchStock(deps: StockDeps): Promise<{ index: Uint8Array; verified: VerifiedSet }> {
  const base = deps.updatesUrl.replace(/\/+$/, "");
  const common = { hosts: [new URL(base).hostname], messages: MESSAGES };
  let index: Uint8Array;
  try {
    index = (await deps.download({ ...common, url: `${base}/index.json`, maxBytes: MAX_INDEX_BYTES })).data;
  } catch (e) {
    throw e instanceof DownloadError ? new DownloadError(e.kind, MESSAGES) : e;
  }
  const described = describeIndex(index, deps.boardId);
  const total = described.set.parts.reduce((sum, p) => sum + p.size, 0);
  let done = 0;
  let percent = -1;
  const report = (received: number): void => {
    const next = Math.floor((received * 100) / total);
    if (next === percent) return;
    percent = next;
    deps.onProgress?.({ received, total });
  };
  report(0);
  const verified = await verifyParts(described, async (file) => {
    const part = described.set.parts.find((p) => p.name === file.name)!;
    const { data } = await deps.download({
      ...common, url: `${base}/${file.path}`, maxBytes: part.size, size: part.size, sha256: part.sha256,
      onProgress: (p) => report(done + p.received),
    });
    done += part.size;
    report(done);
    return data;
  });
  return { index, verified };
}
