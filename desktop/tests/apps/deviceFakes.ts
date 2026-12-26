// A fake device and image set for the Device section's tests.
import { createHash } from "node:crypto";
import type { FlashableImageSet, ImagePartData } from "../../shared/firmware/imageSet";
import { sha256Hex } from "../../shared/firmware/hash";
import type { PortOutcome } from "../../shared/ipc/flash";
import type { ChipInfo, InstallDeps, InstallState, WriteFile } from "../../renderer/apps/device/flashModel";
import { imageHead, makeParts, partitionTable } from "../firmware/helpers";

export const CHIP: ChipInfo = { chipName: "ESP32-S3", secureDownload: false, bootloaderOffset: 0, imageChipId: 9, flashSize: 0x1000000 };

export async function makeImage(chipId = 9): Promise<{ set: FlashableImageSet; parts: ImagePartData[] }> {
  const table = partitionTable();
  const layout = makeParts(table, { "bootloader.bin": { size: 64 }, "firmware.bin": { size: 128 }, "boot_app0.bin": { size: 0x2000 } });
  const parts = await Promise.all(layout.map(async (p): Promise<ImagePartData> => {
    let data = new Uint8Array(p.size);
    if (p.name === "partitions.bin") data = new Uint8Array(table);
    else if (p.name !== "boot_app0.bin") data.set(imageHead(chipId));
    return { ...p, sha256: await sha256Hex(data), md5: createHash("md5").update(data).digest("hex"), data };
  }));
  const set: FlashableImageSet = {
    id: "set-1", source: "stock", boardId: "stopwatch", boardLabel: "Stopwatch", chipFamily: "ESP32-S3",
    version: "v1.0.0", createdAt: 0, parts: parts.map(({ name, offset, size, sha256 }) => ({ name, offset, size, sha256 })),
  };
  return { set, parts };
}

export interface Fake {
  deps: InstallDeps<string>;
  log: string[];
  regs: [number, number, number | undefined][];
  written: WriteFile[];
}

export interface FakeOptions {
  chip?: Partial<ChipInfo>;
  parts: ImagePartData[];
  noPort?: PortOutcome;
  failWrite?: Error;
  /** The register write (0-based) from which the port is gone. */
  lostAtReg?: number;
}

export function fakeDevice(o: FakeOptions): Fake {
  const log: string[] = [];
  const regs: Fake["regs"] = [];
  const written: WriteFile[] = [];
  const deps: InstallDeps<string> = {
    requestPort: async () => { if (o.noPort) throw new Error("NotFoundError"); return "port"; },
    portOutcome: async () => o.noPort ?? "one",
    openLink: () => ({
      connect: async () => { log.push("connect"); return { ...CHIP, ...o.chip }; },
      erase: async () => { log.push("erase"); },
      write: async (files, onProgress) => {
        log.push("write");
        written.push(...files);
        files.forEach((f, i) => onProgress(i, f.data.length, f.data.length));
        if (o.failWrite) throw o.failWrite;
      },
      writeReg: async (address, value, mask) => {
        if (o.lostAtReg !== undefined && regs.length >= o.lostAtReg) throw new Error("port lost");
        regs.push([address, value, mask]);
      },
      close: async () => { log.push("close"); },
    }),
    readImage: async () => o.parts,
    sleep: async () => {},
  };
  return { deps, log, regs, written };
}

export async function collect(run: (report: (s: InstallState) => void) => Promise<void>): Promise<InstallState[]> {
  const states: InstallState[] = [];
  await run((s) => states.push(s));
  return states;
}
