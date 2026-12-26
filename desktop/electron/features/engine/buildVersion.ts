// The version a local build carries: the source's version plus "-custom".

/** What scripts/config/boards.py accepts (VERSION_OK, MAX_VERSION); tests/main/engine/build.test.ts keeps them in step. */
const MAX_LENGTH = 40;
const SUFFIX = "-custom";
const SEMVER = /^v?(\d+\.\d+\.\d+)(?:-([0-9A-Za-z.-]+))?$/;

/** "v0.1.0-61-gabc1234" -> "v0.1.0-61-gabc1234-custom". A bare commit hash (no tags) goes after v0.0.0. */
export function customVersion(sourceVersion: string): string {
  const match = SEMVER.exec(sourceVersion);
  const core = `v${match?.[1] ?? "0.0.0"}`;
  const rest = (match ? (match[2] ?? "") : sourceVersion).replace(/[^0-9A-Za-z.-]/g, "");
  const room = Math.max(0, MAX_LENGTH - core.length - SUFFIX.length - 1);
  const middle = rest.slice(0, room);
  return `${core}${middle ? `-${middle}` : ""}${SUFFIX}`;
}
