// The pinned private Python, per computer type, and where it may be downloaded from.
import pins from "../../../resources/python/pins.json";

export interface PythonPin { url: string; sha256: string; size: number; tested: boolean }

export const PYTHON_VERSION: string = pins.pythonVersion;

/** A GitHub release asset is served by one of these, the first URL and its redirect included. */
export const PYTHON_HOSTS: readonly string[] = ["github.com", "release-assets.githubusercontent.com", "objects.githubusercontent.com"];

/**
 * Free space asked for before the build tools are installed. The tools measured 6.6 GB after a first build
 * (Linux x64, 2026-12-26; other systems not measured). 8 GB stays: it leaves about 1.4 GB for the tree being
 * built, its output and a newer platform that is a little larger.
 */
export const REQUIRED_FREE_BYTES = 8 * 1024 ** 3;

export const pinKey = (platform: NodeJS.Platform, arch: string): string => `${platform}-${arch}`;

export function selectPythonPin(platform: NodeJS.Platform, arch: string): PythonPin | null {
  return (pins.platforms as Record<string, PythonPin | undefined>)[pinKey(platform, arch)] ?? null;
}
