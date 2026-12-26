import { test } from "node:test";
import assert from "node:assert/strict";
import { brand } from "../../desktop/shared/brand.ts";
import { readRepoFile } from "../src/lib/device";
import { APP_TAG_PREFIX, studioRelease } from "../src/lib/studio";

test("the release's names and links follow the app's version and brand", () => {
  const { version } = JSON.parse(readRepoFile("desktop/package.json"));
  const release = studioRelease();
  const tag = `${APP_TAG_PREFIX}${version}`;
  const deb = `${brand.packageName}_${version}_amd64.deb`;
  const download = `${brand.links.releases}/download/${tag}/${deb}`;
  assert.equal(release.name, brand.name);
  assert.equal(release.version, version);
  assert.equal(release.tag, tag);
  assert.equal(release.debFile, deb);
  assert.equal(release.downloadUrl, download);
  assert.equal(release.releaseUrl, `${brand.links.releases}/tag/${tag}`);
  assert.equal(release.checksumUrl, `${brand.links.releases}/download/${tag}/SHA256SUMS`);
  assert.deepEqual(release.commands, [`curl -fLO ${download}`, `sudo apt install ./${deb}`]);
});

test("the copy of the app's tag prefix matches updateModel.ts", () => {
  const source = readRepoFile("desktop/electron/features/updateModel.ts");
  const prefix = source.match(/export const APP_TAG_PREFIX = "([^"]*)";/)?.[1];
  assert.equal(APP_TAG_PREFIX, prefix);
});
