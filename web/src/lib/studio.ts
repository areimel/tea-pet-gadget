import { APP_TAG_PREFIX, brand } from "@tea-pet/brand";
import { readRepoFile } from "./device";

/**
 * The desktop app's release facts, for the Desktop app page. The version comes from desktop/package.json and
 * the names, links and tag prefix from @tea-pet/brand, so a new app release needs no edit here.
 */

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
