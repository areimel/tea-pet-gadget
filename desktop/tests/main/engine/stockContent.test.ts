import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { selectFiles, trackedFiles } from "../../../scripts/bundle-source.mjs";
import { firmwareDir } from "../../../scripts/lib/repoPaths.mjs";
import { ContentStore } from "../../../electron/features/engine/contentStore";

// What a user can edit: the pet and theme folders and the teas.
const stock = selectFiles(trackedFiles()).filter((f) => f.startsWith("pets/") || f.startsWith("ui/") || f === "teas.yaml");

const WARNING = "These are the stock items shipped in released apps. Changing any file of a stock pet or theme (or "
  + "teas.yaml) makes the app tell every user who edited that item \"Original updated\". If the change is deliberate "
  + "(new art, a new tea), update the expected hashes in the same commit. Never change them as a side effect (a link "
  + "or comment tweak).";

const root = mkdtempSync(join(tmpdir(), "teapet-stock-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("stock content", () => {
  it("has the bytes released apps know", () => {
    const hashes = stock.sort().map((f) => `${createHash("sha256").update(readFileSync(join(firmwareDir, f))).digest("hex")}  ${f}`);
    const expected = readFileSync(resolve(import.meta.dirname, "../../fixtures/stock-content-hashes.txt"), "utf8").trim().split("\n");
    expect(hashes, WARNING).toEqual(expected);
  });

  // The value the app saves at a user's first edit, as desktop-v0.1.0 computed it: also catches a change in how it is computed.
  it("gives Sprout and its theme the stock hashes of desktop-v0.1.0", async () => {
    const source = join(root, "source");
    for (const file of stock) {
      mkdirSync(dirname(join(source, file)), { recursive: true });
      copyFileSync(join(firmwareDir, file), join(source, file));
    }
    const store = new ContentStore(source, join(root, "content"));
    const snapshot = await store.snapshot();
    const hash = (id: "pet:sprout" | "theme:sprout") => store.stockHash(id, store.item(snapshot, id));
    expect(await hash("pet:sprout"), WARNING).toBe("3d296718a5e0ce5bf5f6007d646bb60dab96b82b6a24dedd60ebb9268ea716ba");
    expect(await hash("theme:sprout"), WARNING).toBe("3c6b6e973b06a3c115033d84e9aee03ba4dabd393581301bbc5785cae1064637");
  });
});
