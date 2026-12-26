// The environment for the private Python and PlatformIO: nothing inherited that could redirect them.
import { posix, win32 } from "node:path";

export interface ChildEnvOptions {
  pythonBinDir: string | readonly string[]; // put first on PATH, in this order
  platformioCoreDir: string;
  platform?: NodeJS.Platform;               // default: this one
}

const DROP_PREFIXES = ["PLATFORMIO_", "PYTHON", "IDF_", "PIP_"];
const dropped = (key: string): boolean => key === "VIRTUAL_ENV" || DROP_PREFIXES.some((p) => key.startsWith(p));

export function childEnv(base: NodeJS.ProcessEnv, o: ChildEnvOptions): Record<string, string> {
  const windows = (o.platform ?? process.platform) === "win32";
  const env: Record<string, string> = {};
  let pathKey: string | undefined; // Windows names are case-insensitive: "Path", "PATH", ...
  let path = "";
  for (const [key, value] of Object.entries(base)) {
    if (value === undefined || dropped(key.toUpperCase())) continue;
    if (windows ? key.toUpperCase() === "PATH" : key === "PATH") {
      if (pathKey === undefined) { pathKey = key; path = value; }
      continue;
    }
    env[key] = value;
  }
  const first = typeof o.pythonBinDir === "string" ? [o.pythonBinDir] : o.pythonBinDir;
  env[pathKey ?? (windows ? "Path" : "PATH")] = [...first, ...(path ? [path] : [])].join((windows ? win32 : posix).delimiter);
  env.PLATFORMIO_CORE_DIR = o.platformioCoreDir;
  env.PLATFORMIO_SETTING_ENABLE_TELEMETRY = "false";
  env.PYTHONNOUSERSITE = "1";
  env.PYTHONDONTWRITEBYTECODE = "1";
  return env;
}
