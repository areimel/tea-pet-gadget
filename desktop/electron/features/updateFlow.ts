// What the app's updater and the command line both do: look for a newer release, download and verify its
// installer, and install it. No electron import and no state: the caller says where it runs.
import { spawn as nodeSpawn } from "node:child_process";
import { accessSync, constants, mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { brand } from "../../shared/brand";
import { readJson, removeJson, writeJson } from "../store/jsonStore";
import { host } from "./host";
import { log } from "./logger";
import { fetchJson } from "./net";
import { downloadRelease, sha256OfFile, type DownloadJob } from "./updateDownload";
import * as M from "./updateModel";

export const CACHE_FILE = "update-cache.json";
const PKEXEC = "/usr/bin/pkexec";
const APT_GET = "/usr/bin/apt-get";
export const FACTS: M.ReleaseFacts = { repo: brand.repo, packageName: brand.packageName };
const RELEASES_URL = `https://api.github.com/repos/${brand.repo}/releases?per_page=${M.RELEASE_PAGE_SIZE}`;
/** Only these variables reach pkexec: enough for the desktop's password prompt, nothing else. */
const ENV_KEYS = ["DISPLAY", "WAYLAND_DISPLAY", "XAUTHORITY", "XDG_RUNTIME_DIR", "DBUS_SESSION_BUS_ADDRESS", "XDG_SESSION_TYPE"] as const;

export type Env = Readonly<Record<string, string | undefined>>;
export interface RunningCopy { packaged: boolean; env: Env }

const executable = (p: string): boolean => {
  try { accessSync(p, constants.X_OK); return true; } catch { return false; }
};

/** The dev stand-in feed: a JSON file holding one release or a list of them. Ignored in a packaged app. */
export const devFeed = ({ packaged, env }: RunningCopy): string | null => (!packaged && env.APP_UPDATE_FEED ? env.APP_UPDATE_FEED : null);

/** The app's newest release, or null when there is none. Rejects when it cannot be read. */
export async function fetchLatest(copy: RunningCopy): Promise<M.Release | null> {
  const feed = devFeed(copy);
  if (feed) return M.latestRelease([JSON.parse(readFileSync(feed, "utf8"))].flat(), FACTS);
  return fetchJson(RELEASES_URL, (raw) => M.latestRelease(raw, FACTS));
}

/** How this copy can take `release`. */
export function methodFor(release: M.Release | null, packaged: boolean) {
  return M.installMethod({
    platform: process.platform, arch: process.arch, packaged,
    hasPkexec: executable(PKEXEC), hasApt: executable(APT_GET),
    hasAssets: release?.debUrl != null && release.sumsUrl != null,
  });
}

// ---- the cached last check ----

export const readCache = (): M.CacheFile => readJson(CACHE_FILE, (raw) => M.healCache(raw, FACTS));

export function writeCache(checkedAt: number, release: M.Release | null): void {
  try { mkdirSync(host().userData, { recursive: true }); } catch { /* writeJson then reports it */ }
  if (!writeJson(CACHE_FILE, { version: 1, checkedAt, release })) log.warn("update", "Could not remember the check");
}

export const removeCache = (): void => removeJson(CACHE_FILE);

// ---- download ----

export const debFileName = (version: string): string => `${brand.packageName}_${version}_amd64.deb`;

/** A private folder for one download, under `base` (the temporary folder). */
export const makeDownloadDir = (base: string): string => mkdtempSync(join(base, `${brand.packageName}-update-`));

export interface DownloadCallbacks { onProgress(received: number, total: number | null): void; onVerifying(): void }

/** Downloads the installer into `dir` and checks it against the release's published checksum. */
export function downloadDeb(
  release: { version: string; debUrl: string; sumsUrl: string }, dir: string, on: DownloadCallbacks,
): DownloadJob {
  return downloadRelease({ debUrl: release.debUrl, sumsUrl: release.sumsUrl, fileName: debFileName(release.version), dir, ...on });
}

// ---- install ----

export type InstallOutcome =
  | { result: "changed" }                        // the file is not the one that was verified
  | { result: "superseded" }
  | { result: "ran"; code: number | null };      // the installer's exit code; -1: it could not be started

export interface InstallOptions {
  env: Env;
  /** False: give up before the installer is started. */
  stillWanted?(): boolean;
  spawn?: typeof nodeSpawn;                      // a test's fake
}

/** Installs a verified file with pkexec and apt-get, which asks for the password. */
export async function installDeb(file: string, sha256: string, o: InstallOptions): Promise<InstallOutcome> {
  // The file sat in a folder this user owns: hash it again right before it is handed to root. This narrows
  // the swap window to the moment between this check and apt reading the file; it does not close it (that
  // needs a root-owned copy or a signed release; see docs/guides/updates.md).
  const actual = await sha256OfFile(file).catch(() => null);
  if (o.stillWanted && !o.stillWanted()) return { result: "superseded" };
  if (actual !== sha256) {
    log.warn("update", "The downloaded file changed before the install");
    return { result: "changed" };
  }
  const env: Record<string, string> = { PATH: "/usr/sbin:/usr/bin:/sbin:/bin", LANG: "C.UTF-8" };
  for (const k of ENV_KEYS) { const v = o.env[k]; if (v) env[k] = v; }
  return new Promise<InstallOutcome>((resolve) => {
    const done = (code: number | null): void => resolve({ result: "ran", code });
    try {
      const child = (o.spawn ?? nodeSpawn)(PKEXEC, [APT_GET, "install", "-y", file], { shell: false, stdio: "ignore", env });
      child.once("error", (e) => { log.warn("update", "Could not start the installer", e); done(-1); });
      child.once("exit", (code) => done(code));
    } catch (e) {
      log.warn("update", "Could not start the installer", e);
      done(-1);
    }
  });
}
