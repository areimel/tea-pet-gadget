import { brand } from "@tea-pet/brand";
import type { DeepLink } from "../../shared/ipc/app";

// tea-pet-studio://home | tea-pet-studio://help | tea-pet-studio://settings | tea-pet-studio://open/<appId>[/<recordId>]
const APP_ID = /^[a-z][a-z0-9-]{0,31}$/;
const MAX_URL = 200;
const RECORD_ID = /^[0-9a-f]{16}$/;
const URL_SHAPE = /^([A-Za-z][A-Za-z0-9+.-]*):\/\/([A-Za-z]+)((?:\/[^/?#\s]+){0,3})\/?$/;

/** Strict: anything that is not exactly one of these forms (query, fragment, extra segments, odd ids) is null. */
export function parseDeepLink(url: string): DeepLink | null {
  if (typeof url !== "string" || url.length > MAX_URL) return null;
  const m = URL_SHAPE.exec(url);
  if (!m || m[1].toLowerCase() !== brand.scheme) return null;
  const host = m[2].toLowerCase();
  const segments = m[3].split("/").slice(1);
  if (host === "home" || host === "help" || host === "settings") return segments.length === 0 ? { view: host } : null;
  if (host !== "open" || segments.length < 1 || segments.length > 2) return null;
  const [appId, recordId] = segments;
  if (!APP_ID.test(appId)) return null;
  if (recordId === undefined) return { view: "app", appId };
  return RECORD_ID.test(recordId) ? { view: "app", appId, recordId } : null;
}

/** The first deep link on a launch or second-instance command line, if any. */
export function argvLink(argv: readonly string[]): DeepLink | null {
  for (const arg of argv.slice(1)) {
    if (typeof arg !== "string") continue;
    if (arg === "--") break;
    const link = parseDeepLink(arg);
    if (link) return link;
  }
  return null;
}
