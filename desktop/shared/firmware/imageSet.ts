// The shape of an installable firmware, shared by the main process and the page.
// Stock (the project site) and local builds both arrive as this.

export const PART_NAMES = ["bootloader.bin", "partitions.bin", "boot_app0.bin", "firmware.bin"] as const;

export type PartName = (typeof PART_NAMES)[number];

export type ImageSource = "stock" | "local";

export interface ImagePart {
  name: PartName;
  offset: number;
  size: number;
  sha256: string;
}

export interface FlashableImageSet {
  /** sha256 of firmware.bin: the page flashes exactly what it showed. */
  id: string;
  source: ImageSource;
  boardId: string;
  boardLabel: string;
  /** index.json boards[].chip, e.g. "ESP32-S3". */
  chipFamily: string;
  version: string;
  /** Milliseconds: when it was fetched or built. */
  createdAt: number;
  /** Exactly PART_NAMES, never merged. */
  parts: ImagePart[];
}

export interface ImagePartData extends ImagePart {
  md5: string;
  data: Uint8Array;
}
