// Reads the firmware project's facts for the builds (vite.config.ts and build-electron.mjs), so no address or
// chip name is typed into TypeScript. The shape is shared/projectFacts.ts.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parse } from "yaml";
import { firmwareDir } from "./repoPaths.mjs";

const BOARD_ID = "stopwatch";
const read = (file) => parse(readFileSync(resolve(firmwareDir, file), "utf8"));

function text(value, path) {
  if (typeof value !== "string" || !value) throw new Error(`Missing ${path}`);
  return value;
}

function count(config, section, key) {
  const value = config?.[section]?.[key];
  if (!Number.isInteger(value) || value < 1) throw new Error(`Missing config.yaml ${section}.${key}`);
  return value;
}

export function projectFacts() {
  const config = read("config.yaml");
  const board = read("boards/boards.yaml")?.[BOARD_ID];
  return {
    website: text(config?.project?.website, "config.yaml project.website"),
    updatesUrl: text(config?.updates?.url, "config.yaml updates.url"),
    board: {
      id: BOARD_ID,
      label: text(board?.label, `boards.yaml ${BOARD_ID}.label`),
      chip: text(board?.chip, `boards.yaml ${BOARD_ID}.chip`),
    },
    timing: {
      doubleClickMs: count(config, "gestures", "double_click_ms"),
      longPressMs: count(config, "gestures", "long_press_ms"),
      alertRepeatMs: count(config, "alert", "repeat_s") * 1000,
      alertPlays: count(config, "alert", "plays"),
      idleTimeoutMs: count(config, "idle", "timeout_s") * 1000,
      brightness: count(config, "display", "brightness"),
      dimBrightness: count(config, "idle", "dim_brightness"),
    },
  };
}

/** For `define` in both bundlers. */
export const projectDefine = () => ({ __PROJECT__: JSON.stringify(projectFacts()) });
