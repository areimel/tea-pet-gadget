// The app's build service: the real trees, tools and image store.
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { isBuilding } from "../../../shared/buildPhases";
import { registerLocalImageSet } from "../flash/imageSets";
import { host } from "../host";
import { log } from "../logger";
import { captureTree } from "./baseline";
import { buildPlanHash } from "./buildPlanHash";
import { createBuildService, healLastBuild, type BuildService, type LastBuild } from "./buildService";
import { runProcess } from "./process";
import { tryLock } from "./processLock";
import { sha256, writeFileAtomic } from "./sourceFs";
import { pioCommand, pythonPath, toolEnv, toolchainState } from "./toolchain";
import { runCheck } from "./validate";
import { contentStore, lockFile, prepareTree, sourceDir, sourceInfo } from "./workspace";

/** Where the last build's summary and the packaging folders are. */
export const buildDir = (): string => join(host().userData, "build");

export const readLastBuild = (): Promise<LastBuild | null> =>
  readFile(join(buildDir(), "last.json"), "utf8").then((t) => healLastBuild(JSON.parse(t)), () => null).catch(() => null);

let service: BuildService | null = null;
let unsubscribe: (() => void) | null = null;

/** platformio.ini pins the platform and libraries, so it names the tools a build needs. */
export const firmwareToolsKey = (): Promise<string> => readFile(join(sourceDir(), "platformio.ini"), "utf8");

function create(): BuildService {
  const userData = host().userData;
  const dir = buildDir();
  const created = createBuildService({
    envName: __PROJECT__.board.id,
    privateDir: userData,
    sourceInfo,
    prepareTree: () => prepareTree("build"),
    planHash: async () => buildPlanHash(contentStore(), await sourceInfo()),
    tools: toolchainState,
    toolsKey: async () => sha256(await firmwareToolsKey()),
    python: pythonPath,
    toolEnv,
    pioCommand,
    check: runCheck,
    run: (o) => runProcess(o),
    makeOutputDir: async () => { await mkdir(dir, { recursive: true }); return mkdtemp(join(dir, "package-")); },
    removeDir: (path) => rm(path, { recursive: true, force: true }),
    capture: async (tree) => captureTree(tree, await sourceInfo()),
    register: registerLocalImageSet,
    // The same file as the tools: a build and a tools change shut each other out, in any process.
    lock: (what) => tryLock(lockFile("work"), what),
    readLast: readLastBuild,
    writeLast: (last) => writeFileAtomic(join(dir, "last.json"), JSON.stringify(last)),
    onState: (state) => host().emit("build:changed", state),
    onLines: (lines) => host().emit("build:log-lines", lines),
    log: (message) => log.warn("build", message),
  });
  // Called inside the store's lock: the refresh queues behind it and is not awaited here.
  unsubscribe = contentStore().onChange(() => { void created.refresh(); });
  return created;
}

export function buildService(): BuildService {
  service ??= create();
  return service;
}

/** Repairing or removing the tools under a running build would break it halfway. */
export async function refuseDuringBuild(): Promise<void> {
  if (!isBuilding((await buildService().state()).phase)) return;
  throw Object.assign(new Error("A build is running. Cancel it or wait for it to finish first."), { code: "busy" });
}

export async function shutdownBuild(): Promise<void> {
  const ending = service;
  service = null;   // a later buildService() starts a fresh one
  unsubscribe?.();
  unsubscribe = null;
  await ending?.shutdown();
}
