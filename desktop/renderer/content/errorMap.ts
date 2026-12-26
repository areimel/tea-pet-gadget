/** Where each validator message is shown: beside a field, in the banner, or as another item's. The text is never changed. */
import type { ContentId, ValidationError, ValidationResult } from "../../shared/ipc/content";
import { formatKeyPath, parseKeyPath, type KeyPath } from "../../shared/yaml";
import { isOutdated, type SinceCheck } from "./staleness";

export interface BannerLine {
  text: string;
  /** The file and raw key path, for the details disclosure; null when the check gave neither. */
  detail: string | null;
}

export interface MappedErrors {
  /** By formatted key path of a field that is on screen. */
  byField: ReadonlyMap<string, string>;
  /** Messages about this item with no field on screen, and those about no item at all. */
  banner: BannerLine[];
  /** Other items that have problems, each once, in the order the check named them. */
  elsewhere: ContentId[];
}

function pathOf(keyPath: string): KeyPath | null {
  try {
    return parseKeyPath(keyPath);
  } catch {
    return null;
  }
}

/** The field for `keyPath`: itself, else its nearest ancestor among `present`. */
function fieldFor(path: KeyPath | null, present: ReadonlySet<string>): string | null {
  for (let n = path?.length ?? 0; path && n > 0; n--) {
    const key = formatKeyPath(path.slice(0, n));
    if (present.has(key)) return key;
  }
  return null;
}

/** `document` is the edited file's name; a message about another file of the item goes to the banner. */
const inDocument = (e: ValidationError, document?: string) =>
  !document || e.file === document || e.file.endsWith(`/${document}`);

function detailOf(e: ValidationError): string | null {
  const at = e.keyPath ? `at ${e.keyPath}` : "";
  return [e.file, at].filter(Boolean).join(" ") || null;
}

/** With `since`, messages about places of this document that have changed since the check are left out. */
export function mapErrors(
  result: ValidationResult | null, contentId: ContentId | null, present: ReadonlySet<string>, document?: string,
  since: SinceCheck | null = null,
): MappedErrors {
  const byField = new Map<string, string>();
  const banner: BannerLine[] = [];
  const elsewhere = new Set<ContentId>();
  for (const e of result?.errors ?? []) {
    if (e.contentId !== null && e.contentId !== contentId) {
      elsewhere.add(e.contentId);
      continue;
    }
    const here = e.contentId !== null && inDocument(e, document);
    const path = here ? pathOf(e.keyPath) : null;
    if (since && path && isOutdated(since, path)) continue;
    const field = fieldFor(path, present);
    if (field) {
      const before = byField.get(field);
      byField.set(field, before ? `${before}\n${e.message}` : e.message);
    } else {
      // Another file of this item is named, since nothing on screen says which it is.
      const text = !here && e.contentId !== null && e.file ? `In ${e.file.split("/").at(-1)}: ${e.message}` : e.message;
      banner.push({ text, detail: detailOf(e) });
    }
  }
  return { byField, banner, elsewhere: [...elsewhere] };
}

export function errorsFor(
  result: ValidationResult | null, contentId: ContentId | null,
  present: ReadonlySet<string> = new Set(), document?: string,
  since: SinceCheck | null = null,
): { fieldError(path: KeyPath): string | undefined } & Pick<MappedErrors, "banner" | "elsewhere"> {
  const { byField, banner, elsewhere } = mapErrors(result, contentId, present, document, since);
  return { fieldError: (path) => byField.get(formatKeyPath(path)), banner, elsewhere };
}
