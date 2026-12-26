import { fail, obj, point } from "./parse-values";
import type { FontSpec } from "./types";

/** A parsed font.yaml. */
export function parseFont(data: unknown, file = "font.yaml"): FontSpec {
  const f = obj(data);
  const rows: unknown = f["rows"];
  if (!Array.isArray(rows) || !rows.every((r): r is string => typeof r === "string")) fail(file, "bad rows");
  const ink: unknown = f["ink"];
  const channels: number[] = Array.isArray(ink) && ink.length === 3 ? ink.map(Number) : [0, 0, 0];
  return {
    cell: point(f["cell"], "cell", file),
    origin: point(f["origin"], "origin", file),
    pitch: point(f["pitch"], "pitch", file),
    spacing: 1,
    rows,
    ink: "#" + channels.map((c) => c.toString(16).padStart(2, "0")).join(""),
  };
}
