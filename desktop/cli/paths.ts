// Pure: where the data folder and the app's shipped files are.
import { posix, win32 } from "node:path";
import { brand } from "../shared/brand";
import { usageError } from "./errors";

export const DATA_DIR_ENV = "TEA_PET_DATA_DIR";

export interface DataDirInput {
  flag?: string;
  env: Readonly<Record<string, string | undefined>>;
  platform: NodeJS.Platform;
  home: string;
  cwd: string;
}

/** The app's own folder, Electron's appData + the package name, unless --data-dir or TEA_PET_DATA_DIR says otherwise. */
export function resolveDataDir({ flag, env, platform, home, cwd }: DataDirInput): string {
  const path = platform === "win32" ? win32 : posix;
  // Empty is what an unset variable in a script gives (--data-dir="$X"): never fall back to the real folder.
  if (flag === "") throw usageError("--data-dir is empty. Name a folder, or leave the option out.");
  if (flag === undefined && env[DATA_DIR_ENV] === "") throw usageError(`${DATA_DIR_ENV} is empty. Name a folder, or unset it.`);
  const chosen = flag ?? env[DATA_DIR_ENV];
  if (chosen !== undefined) return path.resolve(cwd, chosen);
  const appData = platform === "win32" ? env.APPDATA || path.join(home, "AppData", "Roaming")
    : platform === "darwin" ? path.join(home, "Library", "Application Support")
    : env.XDG_CONFIG_HOME || path.join(home, ".config");
  return path.join(appData, brand.packageName);
}

export interface Resources { packaged: boolean; sourceDir: string; pythonResources: string }

/**
 * `dirname` is the bundle's folder: `<resources>/app.asar/dist-electron` in the app,
 * `desktop/dist-electron` in development.
 */
export function resolveResources(dirname: string, platform: NodeJS.Platform): Resources {
  const path = platform === "win32" ? win32 : posix;
  const packaged = dirname.includes("app.asar");
  const root = packaged ? path.join(dirname, "..", "..") : path.join(dirname, "..", "resources");
  return { packaged, sourceDir: path.join(root, "source"), pythonResources: path.join(root, "python") };
}
