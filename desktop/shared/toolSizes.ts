import type { ToolchainStep } from "./ipc/toolchain";

// The download size is still an ESTIMATE (PlatformIO's caches held about 675 MB after an install).
// The disk size was measured once, on Linux x64, 2026-12-26: 6.6 GB of tools after the first build.
export const BUILD_TOOLS_DOWNLOAD_ESTIMATE = "about 750 MB";
export const BUILD_TOOLS_DISK_ESTIMATE = "about 7 GB";

export const SIZE_NOTE = `Setting up building downloads ${BUILD_TOOLS_DOWNLOAD_ESTIMATE} and takes ${BUILD_TOOLS_DISK_ESTIMATE} of disk space.`;

/** What each step of setting the tools up brings, as named in the middle of a sentence. */
export const TOOL_STEP_NAMES: Record<ToolchainStep, string> = {
  python: "Python",
  packages: "helper packages",
  platformio: "PlatformIO, the build program",
  "firmware-tools": "firmware compilers",
};
