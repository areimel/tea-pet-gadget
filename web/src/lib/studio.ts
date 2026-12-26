import { brand } from "../../../desktop/shared/brand.ts";
import { readRepoFile } from "./device";

/**
 * The desktop app's release facts, for the Desktop app page. The version comes from desktop/package.json and
 * the names and links from desktop/shared/brand.ts, so a new app release needs no edit here.
 */

/**
 * A copy of APP_TAG_PREFIX in desktop/electron/features/updateModel.ts, which imports app internals and so is
 * not imported here. tests/studio.test.ts fails if the two differ.
 */
export const APP_TAG_PREFIX = "desktop-v";

export interface StudioRelease {
  name: string;
  version: string;
  tag: string;
  debFile: string;
  downloadUrl: string;
  releaseUrl: string;
  checksumUrl: string;
  /** The terminal lines that fetch the package and install it. */
  commands: [download: string, install: string];
}

export function studioRelease(): StudioRelease {
  const { version } = JSON.parse(readRepoFile("desktop/package.json")) as { version: string };
  const tag = `${APP_TAG_PREFIX}${version}`;
  const debFile = `${brand.packageName}_${version}_amd64.deb`;
  const files = `${brand.links.releases}/download/${tag}`;
  const downloadUrl = `${files}/${debFile}`;
  return {
    name: brand.name,
    version,
    tag,
    debFile,
    downloadUrl,
    releaseUrl: `${brand.links.releases}/tag/${tag}`,
    checksumUrl: `${files}/SHA256SUMS`,
    commands: [`curl -fLO ${downloadUrl}`, `sudo apt install ./${debFile}`],
  };
}
