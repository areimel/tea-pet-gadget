// Validates an untrusted index.json (scripts/package_firmware.py) for one board.

import { PART_NAMES, type FlashableImageSet, type ImagePart, type PartName } from "./imageSet";

/** SCHEMA_VERSION in scripts/package_firmware.py. */
const SCHEMA_VERSION = 2;
const SHA256 = /^[a-f0-9]{64}$/;
// An allowlist, so no scheme, host, backslash, percent escape, query or fragment gets through.
const SEGMENT = /^[A-Za-z0-9._+-]+$/;

export type IndexErrorCode =
  | "index-invalid"
  | "index-schema"
  | "board-missing"
  | "board-invalid"
  | "parts-invalid"
  | "merged-image"
  | "part-path"
  | "part-number"
  | "part-hash";

export interface IndexError {
  code: IndexErrorCode;
  message: string;
}

export interface PartFile {
  name: PartName;
  /** Relative to the folder holding index.json. */
  path: string;
}

export type ParsedSet = Omit<FlashableImageSet, "source" | "createdAt">;

export type ParseIndexResult =
  | { ok: true; set: ParsedSet; files: PartFile[] }
  | { ok: false; error: IndexError };

class Refused extends Error {
  constructor(readonly code: IndexErrorCode, message: string) {
    super(message);
  }
}

function refuse(code: IndexErrorCode, message: string): never {
  throw new Refused(code, message);
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === "string" && v.length > 0;
const isCount = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= 0;

function safePath(v: unknown): v is string {
  return typeof v === "string" && v.split("/").every((s) => SEGMENT.test(s) && s !== "." && s !== "..");
}

function parsePart(value: unknown): { part: ImagePart; path: string } {
  if (!isRecord(value)) refuse("parts-invalid", "A firmware file entry is not readable.");
  const { path, offset, size, sha256 } = value;
  if (!safePath(path)) refuse("part-path", "A firmware file points somewhere it is not allowed to.");
  const file = path.slice(path.lastIndexOf("/") + 1);
  const name = PART_NAMES.find((n) => n === file);
  if (!name) {
    if (/merged|factory/i.test(file)) refuse("merged-image", "A single combined image could erase your settings.");
    refuse("parts-invalid", "The firmware lists a file that does not belong to it.");
  }
  if (!isCount(offset) || !isCount(size) || size === 0) refuse("part-number", `${name} has an impossible position or size.`);
  if (typeof sha256 !== "string" || !SHA256.test(sha256)) refuse("part-hash", `${name} has no usable checksum.`);
  return { part: { name, offset, size, sha256 }, path };
}

function parse(value: unknown, boardId: string): { set: ParsedSet; files: PartFile[] } {
  if (!isRecord(value)) refuse("index-invalid", "The firmware description is not readable.");
  if (value.schemaVersion !== SCHEMA_VERSION) refuse("index-schema", "The firmware description is in a format this app does not know.");
  const { version, boards } = value;
  if (!isText(version) || !Array.isArray(boards)) refuse("index-invalid", "The firmware description is missing its version or devices.");
  const matches = boards.filter((b): b is Record<string, unknown> => isRecord(b) && b.id === boardId);
  const [board] = matches;
  if (!board) refuse("board-missing", "This firmware has no build for your device.");
  const { label, chip, parts } = board;
  if (matches.length > 1 || !isText(label) || !isText(chip) || !Array.isArray(parts))
    refuse("board-invalid", "The firmware's description of your device is not usable.");

  if (parts.length === 1) refuse("merged-image", "A single combined image could erase your settings.");
  const read = parts.map(parsePart);
  const found = PART_NAMES.map((name) => read.find((r) => r.part.name === name));
  const ordered = found.filter((r): r is { part: ImagePart; path: string } => r !== undefined);
  const firmware = ordered.find((r) => r.part.name === "firmware.bin");
  if (read.length !== PART_NAMES.length || ordered.length !== PART_NAMES.length || !firmware)
    refuse("parts-invalid", "The firmware must be exactly four separate files, each listed once.");

  return {
    set: { id: firmware.part.sha256, boardId, boardLabel: label, chipFamily: chip, version, parts: ordered.map((r) => r.part) },
    files: ordered.map((r) => ({ name: r.part.name, path: r.path })),
  };
}

export function parseIndex(value: unknown, boardId: string): ParseIndexResult {
  try {
    return { ok: true, ...parse(value, boardId) };
  } catch (error) {
    if (!(error instanceof Refused)) throw error;
    return { ok: false, error: { code: error.code, message: error.message } };
  }
}
