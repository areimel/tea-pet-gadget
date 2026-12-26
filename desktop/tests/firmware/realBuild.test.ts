// Runs against this checkout's build output; skipped where there is none.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { checkImageSet } from "../../shared/firmware/checkImageSet";
import { PART_NAMES, type ImagePart, type PartName } from "../../shared/firmware/imageSet";
import { flashLayout, parsePartitions } from "../../shared/firmware/partitions";
import { S3 } from "./helpers";
import { firmwareDir } from "../../scripts/lib/repoPaths.mjs";

const build = resolve(firmwareDir, ".pio/build/stopwatch");
const packages = join(process.env.PLATFORMIO_CORE_DIR ?? join(homedir(), ".platformio"), "packages");

// Found as resolve_boot_app0 in scripts/package_firmware.py does.
const bootApp0 = (existsSync(packages) ? readdirSync(packages).sort() : [])
  .filter((name) => name.startsWith("framework-arduinoespressif32"))
  .map((name) => join(packages, name, "tools/partitions/boot_app0.bin"))
  .find((path) => existsSync(path));

const present = bootApp0 !== undefined && PART_NAMES.every((n) => n === "boot_app0.bin" || existsSync(join(build, n)));

describe.skipIf(!present)("the real stopwatch build", () => {
  const read = (name: PartName) => new Uint8Array(readFileSync(name === "boot_app0.bin" ? bootApp0! : join(build, name)));

  it("has nvs at 0x9000", () => {
    expect(flashLayout(parsePartitions(read("partitions.bin"))).nvs.offset).toBe(0x9000);
  });

  it("passes every check", () => {
    const table = read("partitions.bin");
    const layout = flashLayout(parsePartitions(table));
    const offsets: Record<PartName, number> = {
      "bootloader.bin": S3.bootloaderOffset, "partitions.bin": S3.partitionsOffset,
      "boot_app0.bin": layout.otadata.offset, "firmware.bin": layout.app.offset,
    };
    const parts: ImagePart[] = PART_NAMES.map((name) => ({ name, offset: offsets[name], size: read(name).length, sha256: "" }));
    const heads = { "bootloader.bin": read("bootloader.bin"), "firmware.bin": read("firmware.bin") };
    expect(checkImageSet({ parts }, table, S3, heads)).toEqual([]);
  });
});
