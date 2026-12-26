// Where the repository and the PlatformIO firmware project are, for the scripts and the tests.
import { resolve } from "node:path";

export const repoDir = resolve(import.meta.dirname, "..", "..", "..");
export const FIRMWARE_FOLDER = "firmware";
export const firmwareDir = resolve(repoDir, FIRMWARE_FOLDER);
