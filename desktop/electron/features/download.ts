// The real-IO side of downloadCore.ts: the host's network, node:fs as the disk.
import * as core from "./downloadCore";
import type { Hop } from "./downloadCore";
import { host } from "./host";

export * from "./downloadCore";

/** One request, no redirect followed: a 3xx comes back with its Location and the caller decides. */
export const openHop = (url: string, signal: AbortSignal): Promise<Hop> => host().openHop(url, signal);

export const downloadFile = (o: core.FileOptions): Promise<core.DownloadedFile> => core.downloadFile({ open: openHop }, o);
export const downloadBytes = (o: core.BytesOptions): Promise<core.DownloadedBytes> => core.downloadBytes({ open: openHop }, o);
