// The pinned private Python, per computer type, and where it may be downloaded from.
import pins from "../../../resources/python/pins.json";

export interface PythonPin { url: string; sha256: string; size: number; tested: boolean }

export const PYTHON_VERSION: string = pins.pythonVersion;

/** A GitHub release asset is served by one of these, the first URL and its redirect included. */
export const PYTHON_HOSTS: readonly string[] = ["github.com", "release-assets.githubusercontent.com", "objects.githubusercontent.com"];

/** Free space asked for before the build tools are installed. An estimate (about 6 GB used) until measured. */
export const REQUIRED_FREE_BYTES = 8 * 1024 ** 3;

export const pinKey = (platform: NodeJS.Platform, arch: string): string => `${platform}-${arch}`;

export function selectPythonPin(platform: NodeJS.Platform, arch: string): PythonPin | null {
  return (pins.platforms as Record<string, PythonPin | undefined>)[pinKey(platform, arch)] ?? null;
}
