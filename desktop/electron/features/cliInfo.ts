// The real values behind cliInfoCore.ts.
import { app } from "electron";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { DATA_DIR_ENV, resolveDataDir } from "../../cli/paths";
import type { CliInfo } from "../../shared/ipc/app";
import { buildCliInfo } from "./cliInfoCore";

/** Where the .deb puts the command (electron-builder.yml). */
const WRAPPER = "/usr/bin/tea-pet";

export async function cliInfo(): Promise<CliInfo> {
  // Only the groups that hold the commands shown, and only when the page asks. They are imported one by one:
  // the registry would bring the drawing code, which needs the page's types, into the main process.
  const groups = await Promise.all([
    import("../../cli/commands/status"), import("../../cli/commands/tea"), import("../../cli/commands/pack"),
  ]);
  const docs = groups.flatMap((g) => g.commands);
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
