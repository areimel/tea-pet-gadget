// The real values behind cliInfoCore.ts.
import { app } from "electron";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { DATA_DIR_ENV, resolveDataDir } from "../../cli/paths";
import type { CliInfo } from "../../shared/ipc/app";
import { buildCliInfo, firstCommandDocs } from "./cliInfoCore";

/** Where the .deb puts the command (electron-builder.yml). */
const WRAPPER = "/usr/bin/tea-pet";

export async function cliInfo(): Promise<CliInfo> {
  const docs = await firstCommandDocs();   // only when the page asks
  const { [DATA_DIR_ENV]: _chosen, ...env } = process.env;
  const usual = resolveDataDir({ env, platform: process.platform, home: homedir(), cwd: process.cwd() });
  const userData = app.getPath("userData");
  return buildCliInfo({
    platform: process.platform,
    packaged: app.isPackaged,
    execPath: process.execPath,
    dirname: __dirname,
    wrapperInstalled: existsSync(WRAPPER),
    dataDir: userData === usual ? undefined : userData,
    docs,
  });
}
