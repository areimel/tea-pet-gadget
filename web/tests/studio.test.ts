import { test } from "node:test";
import assert from "node:assert/strict";
import { APP_TAG_PREFIX, brand } from "@tea-pet/brand";
import { readRepoFile } from "../src/lib/device";
import { studioRelease } from "../src/lib/studio";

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
