// In-app updates: the app's side of updateFlow.ts (which the command line uses too). It holds the state the
// page is shown, notifies, and restarts. The page sends no argument to any of this: the release, its URLs and
// the file never leave main. To cut the feature out, delete the update* files and their index lines.
import { app } from "electron";
import { brand } from "../../shared/brand";
import type { UpdateState } from "../../shared/ipc/update";
import { isSuperseded } from "../../shared/superseded";
import { emit } from "../ipc/handle";
import { watchFiles } from "../store/fileWatch";
import { getSettings, onSettingsChanged, updateSettings } from "../store/settings";
import { host } from "./host";
import { log } from "./logger";
import { notify } from "./notifications";
import { showWindow } from "../window";
import { removeDownloadDir, type DownloadJob } from "./updateDownload";
import { DOWNLOAD_MESSAGES, DownloadError } from "./updateDownloadCore";
import * as flow from "./updateFlow";
import * as M from "./updateModel";

let core: M.Core = M.initialCore();
let generation = 0;                  // bumped by a data reset and by shutdown: older async work must not touch state
let flight: Promise<void> | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let job: DownloadJob | null = null;
let downloadDir: string | null = null;
let filePath: string | null = null;  // the verified .deb, set only in phase "ready"
let fileSha: string | null = null;   // the sha256 it was verified against; install() checks the file again
let relaunchAt: number | null = null;
let lastProgressPush = 0;
let stopWatching: (() => void) | null = null;

const thisCopy = (): flow.RunningCopy => ({ packaged: app.isPackaged, env: process.env });
const method = (): ReturnType<typeof flow.methodFor> => flow.methodFor(core.release, app.isPackaged);

export function getUpdateState(): UpdateState {
  const m = method();
  return M.toState(core, {
    currentVersion: app.getVersion(), skippedVersion: getSettings().skippedVersion,
    method: m.method, methodReason: m.reason,
  });
}

function set(next: M.Core): void {
  core = next;
  emit("update:changed", getUpdateState());
}

function cleanDir(): void {
  if (downloadDir) removeDownloadDir(downloadDir);
  downloadDir = null; filePath = null; fileSha = null;
}

// ---- check ----

async function runCheck(manual: boolean): Promise<void> {
  const gen = generation;
  const previous = core;
  set(M.checkStarted(core, manual));
  try {
    const latest = await flow.fetchLatest(thisCopy());
    if (gen !== generation) return;
    const found = M.newerOrNull(latest, app.getVersion());
    const now = Date.now();
    // A check must not disturb a download or install that started meanwhile.
    if (M.canCheck(core.phase)) set(M.checkFound(core, found, now)); else core = { ...core, checkedAt: now };
    flow.writeCache(now, found);
    if (found && getSettings().skippedVersion !== found.version && M.isFirstSighting(found, previous.release)) {
      notify({ title: `${brand.name} ${found.version} is available`, body: "Open the app to update.", onClick: showWindow });
    }
  } catch (e) {
    if (gen !== generation) return;
    log.warn("update", manual ? "Update check failed" : "Automatic update check failed", e);
    if (M.canCheck(core.phase)) set(M.checkFailed(core, manual, previous));
  }
}

export function checkForUpdate(o: { manual: boolean }): Promise<UpdateState> {
  if (!M.canCheck(core.phase) && core.phase !== "checking") return Promise.resolve(getUpdateState());
  flight ??= runCheck(o.manual).finally(() => { flight = null; });
  return flight.then(getUpdateState);
}

// ---- download ----

export async function startDownload(): Promise<void> {
  const r = core.release;
  if (!r || !r.debUrl || !r.sumsUrl || !M.canDownload(core.phase, method().method)) return;
  const gen = generation;
  let dir: string;
  try {
    dir = flow.makeDownloadDir(app.getPath("temp"));
  } catch (e) {
    log.warn("update", "Could not make a download folder", e);
    set(M.downloadFailed(core));
    return;
  }
  downloadDir = dir;
  lastProgressPush = 0;
  set(M.downloadStarted(core));
  const mine = flow.downloadDeb({ version: r.version, debUrl: r.debUrl, sumsUrl: r.sumsUrl }, dir, {
    onProgress: (received, total) => {
      if (gen !== generation || job !== mine || core.phase !== "downloading") return;
      const now = Date.now();
      if (!M.shouldPushProgress(now, lastProgressPush, received, total)) return;
      lastProgressPush = now;
      set(M.downloadProgress(core, received, total));
    },
    onVerifying: () => { if (gen === generation && job === mine) set(M.downloadVerifying(core)); },
  });
  job = mine;
  try {
    const done = await mine.promise;
    if (gen !== generation || job !== mine) return;
    filePath = done.path; fileSha = done.sha256;
    set(M.downloadReady(core));
  } catch (e) {
    if (gen !== generation || job !== mine) return;
    cleanDir();
    if (isSuperseded(e)) set(M.downloadCancelled(core));
    else { log.warn("update", "Download failed", e); set(M.downloadFailed(core, e instanceof DownloadError ? e.message : undefined)); }
  } finally {
    if (job === mine) job = null;
  }
}

export function cancelDownload(): void {
  if (job && (core.phase === "downloading" || core.phase === "verifying")) job.cancel();
}

// ---- install ----

export async function install(): Promise<void> {
  if (core.phase !== "ready" || !filePath || !fileSha || method().method !== "auto") return;
  const gen = generation;
  const file = filePath;
  const sha = fileSha;
  set(M.installStarted(core));
  const outcome = await flow.installDeb(file, sha, { env: process.env, stillWanted: () => gen === generation });
  if (gen !== generation || outcome.result === "superseded") return;
  if (outcome.result === "changed") {
    cleanDir();
    set(M.downloadFailed(core, DOWNLOAD_MESSAGES.mismatch));
  } else if (outcome.code === 0) {
    cleanDir();
    set(M.installDone(core));
  } else {
    log.warn("update", `Install exited with ${outcome.code}`);
    set(M.installFailed(core, M.installErrorMessage(outcome.code)));
  }
}

// ---- restart ----

/** Quits through the close guard; shutdown() then calls relaunchIfRequested(). */
export function restart(): void {
  if (core.phase !== "installed") return;
  relaunchAt = Date.now();
  app.quit();
}

/** Called from main's real shutdown path only, so a quit the close guard held back does not relaunch. */
export function relaunchIfRequested(): void {
  const armed = M.relaunchArmed(relaunchAt, Date.now());
  relaunchAt = null;
  if (armed) app.relaunch();
}

// ---- skip, start, stop, reset ----

export function skip(): void {
  if (core.release) updateSettings({ skippedVersion: core.release.version });
}

/** Another program (the command line) checked or cleared the cached release. Never disturbs a download or install. */
function reloadCache(): void {
  if (core.phase !== "idle" && core.phase !== "available") return;
  const cached = flow.readCache();
  const known = M.newerOrNull(cached.release, app.getVersion());
  if (cached.checkedAt === core.checkedAt && known?.version === core.release?.version) return;
  set(known ? M.checkFound(core, known, cached.checkedAt ?? Date.now()) : { ...M.initialCore(), checkedAt: cached.checkedAt });
}

export function initUpdates(): void {
  const cached = flow.readCache();
  core = { ...M.initialCore(), checkedAt: cached.checkedAt };
  const known = M.newerOrNull(cached.release, app.getVersion());
  if (known) core = M.checkFound(core, known, cached.checkedAt ?? Date.now());
  onSettingsChanged(() => emit("update:changed", getUpdateState()));   // `skipped` is derived from settings
  emit("update:changed", getUpdateState());
  stopWatching ??= watchFiles(host().userData, [flow.CACHE_FILE], reloadCache);
  const tick = (): void => {
    if (flow.devFeed(thisCopy()) || M.shouldAutoCheck(Date.now(), core.checkedAt, getSettings().autoCheckUpdates)) void checkForUpdate({ manual: false });
  };
  tick();
  timer = setInterval(tick, M.CHECK_INTERVAL_MS);
  timer.unref();
}

export function shutdownUpdates(): void {
  generation++;
  stopWatching?.();
  stopWatching = null;
  if (timer) clearInterval(timer);
  timer = null;
  job?.cancel();
  job = null;
  cleanDir();
}

/** Data reset: forget the cached release and supersede anything running. */
export function clearUpdateCache(): void {
  generation++;
  job?.cancel();
  job = null;
  flight = null;
  cleanDir();
  flow.removeCache();
  set(M.initialCore());
}
