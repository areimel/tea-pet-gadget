/** Where each validator message is shown: beside a field, or in the banner. The text is never changed. */
import type { ContentId, ValidationError, ValidationResult } from "../../shared/ipc/content";
import { formatKeyPath, parseKeyPath, type KeyPath } from "../../shared/yaml";
import { isOutdated, type SinceCheck } from "./staleness";

export interface MappedErrors {
  /** By formatted key path of a field that is on screen. */
  byField: ReadonlyMap<string, string>;
  banner: string[];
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
const isHere = (e: ValidationError, contentId: ContentId, document?: string) =>
  e.contentId === contentId && (!document || e.file === document || e.file.endsWith(`/${document}`));

/** A banner line says where, since nothing beside it does. */
function located(e: ValidationError, here: boolean): string {
  const at = e.keyPath ? `at ${e.keyPath}` : "";
  if (!here && e.file) return `In ${e.file}${at && ` ${at}`}: ${e.message}`;
  return at ? `At ${e.keyPath}: ${e.message}` : e.message;
}

/** With `since`, messages about places of this document that have changed since the check are left out. */
export function mapErrors(
  result: ValidationResult | null, contentId: ContentId | null, present: ReadonlySet<string>, document?: string,
  since: SinceCheck | null = null,
): MappedErrors {
  const byField = new Map<string, string>();
  const banner: string[] = [];
  for (const e of result?.errors ?? []) {
    const here = contentId !== null && isHere(e, contentId, document);
    const path = here ? pathOf(e.keyPath) : null;
    if (since && path && isOutdated(since, path)) continue;
    const field = fieldFor(path, present);
    if (field) {
      const before = byField.get(field);
      byField.set(field, before ? `${before}\n${e.message}` : e.message);
    } else banner.push(located(e, here));
  }
  return { byField, banner };
}

export function errorsFor(
  result: ValidationResult | null, contentId: ContentId | null,
  present: ReadonlySet<string> = new Set(), document?: string,
  since: SinceCheck | null = null,
): { fieldError(path: KeyPath): string | undefined; banner: string[] } {
  const { byField, banner } = mapErrors(result, contentId, present, document, since);
  return { fieldError: (path) => byField.get(formatKeyPath(path)), banner };
}
