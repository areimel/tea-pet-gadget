/** Which fields an element shows: the editor's short list, cut down to what the contract allows its type. */
import type { Contract } from "../../../shared/ipc/content";
import { asMap, pointOf, shown } from "./themesModel";

export type FieldKey = "text" | "style" | "align" | "chars" | "scale";

/** `always`: shown even when the element leaves the key out. */
const EDITABLE: readonly { key: FieldKey; always: boolean }[] = [
  { key: "text", always: false },
  { key: "style", always: true },
  { key: "align", always: true },
  { key: "chars", always: false },
  { key: "scale", always: false },
];

export interface ElementFields {
  position: boolean;
  fields: FieldKey[];
  /** Keys shown but not changed here. */
  readOnly: [string, string][];
}

export function fieldsFor(contract: Pick<Contract, "elementTypes"> | null, element: unknown): ElementFields {
  const el = asMap(element);
  const type = typeof el["type"] === "string" ? el["type"] : "";
  const spec = contract && Object.hasOwn(contract.elementTypes, type) ? contract.elementTypes[type] : undefined;
  const allowed = new Set(spec ? [...spec.required, ...spec.optional] : []);
  const position = allowed.has("at") && pointOf(el["at"]) !== null;
  const fields = EDITABLE.filter(({ key, always }) => allowed.has(key) && (always || el[key] !== undefined)).map((f) => f.key);
  const edited = new Set<string>(["type", ...fields, ...(position ? ["at"] : [])]);
  const readOnly = Object.entries(el).filter(([key]) => !edited.has(key)).map(([key, v]): [string, string] => [key, shown(v)]);
  return { position, fields, readOnly };
}
