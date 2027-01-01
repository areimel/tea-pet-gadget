// What the status footer says. The app never opens the device here, and other boards share its USB id, so the
// words claim only that something is plugged in, and a version only as "installed from this app".
import type { Baseline } from "../../shared/ipc/content";
import type { DeviceLink } from "../hooks/useDeviceLink";

export interface FooterInput {
  link: DeviceLink;
  baseline: Baseline | null;
  status: string | null;
  credit: string;
}

export type FooterItem =
  | { kind: "device"; text: string; online: boolean }
  | { kind: "gap" }
  | { kind: "installed" | "status" | "credit"; text: string };

const LINK_WORDS: Record<Exclude<DeviceLink, "unknown">, string> = {
  none: "No device plugged in",
  one: "Device plugged in by USB",
  several: "Several devices plugged in",
};

/** The footer's items, left to right; "gap" pushes what follows to the right. */
export function footerItems({ link, baseline, status, credit }: FooterInput): FooterItem[] {
  const items: FooterItem[] = [];
  if (link !== "unknown") items.push({ kind: "device", text: LINK_WORDS[link], online: link !== "none" });
  if (baseline?.from === "installed" && baseline.version) {
    items.push({ kind: "installed", text: `Last installed from this app: ${baseline.version}` });
  }
  items.push({ kind: "gap" });
  if (status) items.push({ kind: "status", text: status });
  if (credit) items.push({ kind: "credit", text: credit });
  return items;
}

/** The first line of text under "## Credit line" in CREDITS.md, or "". */
export function creditLine(md: string): string {
  const lines = md.split(/\r?\n/).map((line) => line.trim());
  const heading = lines.indexOf("## Credit line");
  if (heading < 0) return "";
  const first = lines.slice(heading + 1).find((line) => line !== "") ?? "";
  return first.startsWith("#") ? "" : first;
}
