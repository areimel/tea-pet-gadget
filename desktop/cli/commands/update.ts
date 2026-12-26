// Updates to the app itself. Nothing saved in the data folder is trusted here: a download or install looks the
// release up again and checks the file against the release's published checksum, all in one process.
import { defineCommand, type Command, type CommandContext } from "../command";
import { confirmed } from "../context";
import { cancelled, failed } from "../errors";
import { formatBytes } from "../../shared/formatBytes";
import { outputPath } from "./editing";
import { brand } from "../../shared/brand";

/** This copy, as the updater sees it. */
async function thisCopy(ctx: CommandContext) {
  const { host } = await import("../../electron/features/host");
  return { packaged: host().packaged, env: ctx.io.env, version: host().appVersion };
}

/** Asks for the newest release; `release` is null when this copy is up to date. */
async function lookUp(ctx: CommandContext) {
  const flow = await import("../../electron/features/updateFlow");
  const M = await import("../../electron/features/updateModel");
  const copy = await thisCopy(ctx);
  let release;
  try {
    release = M.newerOrNull(await flow.fetchLatest(copy), copy.version);
  } catch (e) {
    throw failed(`Could not check for updates. ${e instanceof Error ? e.message : ""}`.trim());
  }
  ctx.signal.throwIfAborted();   // the lookup cannot be cancelled, so Ctrl+C is acted on here
  return { flow, M, copy, release };
}

type Found = Awaited<ReturnType<typeof lookUp>>;

/** Downloads and verifies into `dir`, reporting progress; Ctrl+C stops it. */
async function fetchInstaller(ctx: CommandContext, { flow, M, release }: Found, dir: string) {
  if (!release?.debUrl || !release.sumsUrl) throw failed(`This release has no installer file. See ${brand.links.releases}.`);
  let last = 0;
  ctx.signal.throwIfAborted();   // a signal that has already fired never reaches the listener below
  const job = flow.downloadDeb({ version: release.version, debUrl: release.debUrl, sumsUrl: release.sumsUrl }, dir, {
    onProgress: (received, total) => {
      const now = Date.now();
      if (!M.shouldPushProgress(now, last, received, total)) return;
      last = now;
      ctx.emitProgress({ message: `Downloaded ${formatBytes(received)}${total ? ` of ${formatBytes(total)}` : ""}`, received, total });
    },
    onVerifying: () => ctx.emitProgress({ message: "Checking the download." }),
  });
  const stop = (): void => job.cancel();
  ctx.signal.addEventListener("abort", stop, { once: true });
  try {
    return await job.promise;
  } finally {
    ctx.signal.removeEventListener("abort", stop);
  }
}

const check = defineCommand({
  name: "update check",
  summary: "See whether there is a newer version of the app.",
  details: "Asks GitHub for the app's releases and remembers the answer, as the app does.",
  examples: ["tea-pet update check", "tea-pet update check --json"],
  changes: "nothing",
  run: async (ctx: CommandContext) => {
    const { flow, copy, release } = await lookUp(ctx);
    const { getSettings } = await import("../../electron/store/settingsStore");
    const checkedAt = Date.now();
    flow.writeCache(checkedAt, release);
    const method = flow.methodFor(release, copy.packaged);
    return {
      currentVersion: copy.version,
      updateAvailable: release !== null,
      release: release && { version: release.version, notes: release.notes, publishedAt: release.publishedAt, size: release.size },
      skipped: release !== null && getSettings().skippedVersion === release.version,
      canInstallHere: release !== null && method.method === "auto",
      installNote: release ? method.reason : null,
      checkedAt,
      releasesPage: brand.links.releases,
    };
  },
  text: (d) => {
    if (!d.release) return `Tea Pet Studio ${d.currentVersion} is the newest version.`;
    const how = d.canInstallHere ? "Install it with: tea-pet update install" : `${d.installNote}: ${d.releasesPage}`;
    return [
      `Tea Pet Studio ${d.release.version} is available (you have ${d.currentVersion})${d.skipped ? ", which you chose to skip" : ""}.`,
      ...(d.release.notes ? ["", d.release.notes, ""] : []),
      how,
    ].join("\n");
  },
});

const skip = defineCommand({
  name: "update skip",
  summary: "Stop being told about the newer version that is on offer.",
  details: "Uses the last check. A later release is offered again.",
  examples: ["tea-pet update skip"],
  changes: "settings",
  run: async () => {
    const { readCache } = await import("../../electron/features/updateFlow");
    const { newerOrNull } = await import("../../electron/features/updateModel");
    const { host } = await import("../../electron/features/host");
    const { settingsAreNewer, updateSettings } = await import("../../electron/store/settingsStore");
    const release = newerOrNull(readCache().release, host().appVersion);
    if (!release) throw failed("No newer version is known. Run 'tea-pet update check' first.");
    if (settingsAreNewer()) throw failed("The settings were saved by a newer version of the app, so they were left alone.");
    updateSettings({ skippedVersion: release.version });
    return { skipped: release.version };
  },
  text: (d) => `Version ${d.skipped} will not be offered again.`,
});

const download = defineCommand({
  name: "update download",
  summary: "Download the newer version's installer and check it, without installing it.",
  details: "The installer is a Linux (x64) .deb package. An existing file is never overwritten.",
  flags: [{ name: "out", type: "string", description: "The folder to put the installer in", required: true }],
  examples: ["tea-pet update download --out ~/Downloads"],
  changes: "files",
  longRunning: true,
  run: async (ctx: CommandContext) => {
    const out = await outputPath(ctx, ctx.flags.required("out"), "folder", "--out");
    const found = await lookUp(ctx);
    const { release, flow, copy } = found;
    if (!release) return { downloaded: false, currentVersion: copy.version, version: null, file: null, sha256: null };
    const { constants } = await import("node:fs");
    const { access, copyFile, mkdir, rm } = await import("node:fs/promises");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const { sha256OfFile, removeDownloadDir } = await import("../../electron/features/updateDownload");
    const file = join(out, flow.debFileName(release.version));
    if (await access(file).then(() => true, () => false)) throw failed(`${file} is already there. Move it away first.`);
    const dir = flow.makeDownloadDir(tmpdir());
    ctx.onCleanup(() => removeDownloadDir(dir));
    // Into a private folder first: the downloader sets its folder's permissions, and nothing unchecked
    // should ever appear in the person's folder.
    const done = await fetchInstaller(ctx, found, dir);
    await mkdir(out, { recursive: true });
    await copyFile(done.path, file, constants.COPYFILE_EXCL);
    if (await sha256OfFile(file) !== done.sha256) {
      await rm(file, { force: true });
      throw failed("The copied file did not match its checksum, so it was removed.");
    }
    removeDownloadDir(dir);
    return { downloaded: true, currentVersion: copy.version, version: release.version, file, sha256: done.sha256 };
  },
  text: (d) => (d.downloaded ? `Saved ${d.file}\nSHA-256: ${d.sha256}` : `Tea Pet Studio ${d.currentVersion} is the newest version; nothing to download.`),
});

const install = defineCommand({
  name: "update install",
  summary: "Download the newer version of the app, check it and install it.",
  details: "Only for an app installed from its .deb package on Linux (x64). The system asks for your password. "
    + "The app's version is replaced; your teas, pets, themes and settings stay.",
  examples: ["tea-pet update install", "tea-pet update install --yes"],
  changes: "app",
  destructive: true,
  longRunning: true,
  run: async (ctx: CommandContext) => {
    const found = await lookUp(ctx);
    const { flow, M, release, copy } = found;
    if (!release) return { installed: false, currentVersion: copy.version, version: null };
    const method = flow.methodFor(release, copy.packaged);
    if (method.method !== "auto") throw failed(`${method.reason}. Get version ${release.version} from ${brand.links.releases}.`);
    await confirmed(ctx, `Install Tea Pet Studio ${release.version} in place of ${copy.version}?`);
    const { tmpdir } = await import("node:os");
    const { removeDownloadDir } = await import("../../electron/features/updateDownload");
    const { DOWNLOAD_MESSAGES } = await import("../../electron/features/updateDownloadCore");
    const dir = flow.makeDownloadDir(tmpdir());
    let installing = false;   // the file must stay while the installer reads it
    ctx.onCleanup(() => { if (!installing) removeDownloadDir(dir); });
    const done = await fetchInstaller(ctx, found, dir);
    ctx.signal.throwIfAborted();
    ctx.emitProgress({ message: "Installing. Enter your password if you are asked for it." });
    installing = true;
    try {
      const outcome = await flow.installDeb(done.path, done.sha256, { env: ctx.io.env, stillWanted: () => !ctx.signal.aborted });
      if (outcome.result === "superseded") throw cancelled();
      if (outcome.result === "changed") throw failed(DOWNLOAD_MESSAGES.mismatch);
      if (outcome.code !== 0) throw failed(`${M.installErrorMessage(outcome.code)}.`);
    } finally {
      installing = false;
      removeDownloadDir(dir);
    }
    return { installed: true, currentVersion: copy.version, version: release.version };
  },
  text: (d) => (d.installed
    ? `Installed version ${d.version}. Close and reopen Tea Pet Studio to use it.`
    : `Tea Pet Studio ${d.currentVersion} is the newest version.`),
});

export const commands: readonly Command[] = [check, skip, download, install];
