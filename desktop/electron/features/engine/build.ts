// The app's build service: the real trees, tools and image store.
import { app } from "electron";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { emit } from "../../ipc/handle";
import { registerLocalImageSet } from "../flash/imageSets";
import { log } from "../logger";
import { buildPlanHash } from "./buildPlanHash";
import { createBuildService, healLastBuild, type BuildService } from "./buildService";
import { runProcess } from "./process";
import { sha256, writeFileAtomic } from "./sourceFs";
import { pioCommand, pythonPath, toolEnv, toolchainState } from "./toolchain";
import { runCheck } from "./validate";
import { contentStore, prepareTree, sourceDir, sourceInfo } from "./workspace";

let service: BuildService | null = null;

/** platformio.ini pins the platform and libraries, so it names the tools a build needs. */
export const firmwareToolsKey = (): Promise<string> => readFile(join(sourceDir(), "platformio.ini"), "utf8");

function create(): BuildService {
  const userData = app.getPath("userData");
  const dir = join(userData, "build");
  const record = join(dir, "last.json");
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
    register: registerLocalImageSet,
    readLast: () => readFile(record, "utf8").then((t) => healLastBuild(JSON.parse(t)), () => null).catch(() => null),
    writeLast: (last) => writeFileAtomic(record, JSON.stringify(last)),
    onState: (state) => emit("build:changed", state),
    onLines: (lines) => emit("build:log-lines", lines),
    log: (message) => log.warn("build", message),
  });
  // Called inside the store's lock: the refresh queues behind it and is not awaited here.
  contentStore().onChange(() => { void created.refresh(); });
  return created;
}

export function buildService(): BuildService {
  service ??= create();
  return service;
}

export const shutdownBuild = async (): Promise<void> => { await service?.shutdown(); };
