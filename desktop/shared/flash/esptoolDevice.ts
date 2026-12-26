// The real DeviceLink: esptool-js 0.7.1 over Web Serial.

import { ESPLoader, Transport } from "esptool-js";
import type { ChipInfo, DeviceLink, WriteFile } from "./flashModel";

/** The part of a Web Serial port that esptool-js uses. The browser's SerialPort fits it, and Node can supply its own. */
export interface WebSerialLike {
  getInfo(): { usbVendorId?: number; usbProductId?: number };
  open(options: {
    baudRate: number;
    dataBits?: number;
    stopBits?: number;
    bufferSize?: number;
    parity?: "none" | "even" | "odd";
    flowControl?: "none" | "hardware";
  }): Promise<void>;
  readonly readable: ReadableStream<Uint8Array> | null;
  readonly writable: WritableStream<Uint8Array> | null;
  setSignals(signals: { dataTerminalReady?: boolean; requestToSend?: boolean; break?: boolean }): Promise<void>;
  close(): Promise<void>;
  setBaudRate?(baudRate: number): Promise<void>;
}

export interface LinkOptions {
  /** Takes everything esptool-js would print. Without it esptool-js prints to the console. */
  terminal?: (line: string) => void;
}

/** The stock ROM rate. On the chip's own USB port the number has no effect; keeping it avoids reopening the port. */
const BAUD = 115200;
const CLOSE_TIMEOUT_MS = 3000;

export function openEsptoolLink(port: WebSerialLike, options: LinkOptions = {}): DeviceLink {
  const transport = new Transport(port as unknown as ConstructorParameters<typeof Transport>[0], false);
  const print = options.terminal;
  // Text written without a line end waits here for the rest of its line.
  let pending = "";
  const writeLine = (text: string): void => { print?.(pending + text); pending = ""; };
  // The transport logs some lines even with tracing off.
  if (print) transport.trace = writeLine;
  const terminal = print && { clean: () => {}, writeLine, write: (text: string) => { pending += text; } };
  const loader = new ESPLoader({ transport, baudrate: BAUD, romBaudrate: BAUD, terminal });
  return {
    async connect(): Promise<ChipInfo> {
      await loader.main("default_reset");
      const size = loader.secureDownloadMode ? undefined : await loader.detectFlashSize();
      return {
        chipName: loader.chip.CHIP_NAME,
        secureDownload: loader.secureDownloadMode,
        bootloaderOffset: loader.chip.BOOTLOADER_FLASH_OFFSET,
        // A chip that declares no image id matches no image, so the check stops the install.
        imageChipId: loader.chip.IMAGE_CHIP_ID ?? -1,
        flashSize: size ? loader.flashSizeBytes(size as Parameters<ESPLoader["flashSizeBytes"]>[0]) : undefined,
      };
    },
    async erase(): Promise<void> {
      if (!loader.IS_STUB) throw new Error("The device cannot be erased in this mode");
      await loader.eraseFlash();
    },
    async write(files: WriteFile[], onProgress): Promise<void> {
      // writeFlash hashes the (already 4-byte aligned) bytes it was given, one file at a time and in order.
      let next = 0;
      await loader.writeFlash({
        fileArray: files.map(({ data, address }) => ({ data, address })),
        flashMode: "keep",
        flashFreq: "keep",
        flashSize: "keep",
        eraseAll: false,
        compress: true,
        reportProgress: onProgress,
        calculateMD5Hash: () => files[next++]?.md5 ?? "",
      });
    },
    writeReg: (address, value, mask) => loader.writeReg(address, value, mask),
    async close(): Promise<void> {
      // A port that has just re-enumerated can leave disconnect() waiting for ever.
      await Promise.race([transport.disconnect(), new Promise<void>((done) => setTimeout(done, CLOSE_TIMEOUT_MS))]);
      // After a failed write esptool-js keeps the port's writer locked and disconnect() never reaches close(): close
      // the port ourselves, so it is not left open (closing twice is harmless).
      await port.close().catch(() => undefined);
      if (pending) writeLine("");
    },
  };
}
