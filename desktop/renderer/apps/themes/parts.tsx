/** Small pieces the three panels share. */
import type { ReactNode } from "react";
import { FieldError } from "../../components/common/Field";
import type { Option } from "../../components/common/Dropdown";
import { useFieldError } from "../../content";
import type { KeyPath } from "../../../shared/yaml";

export const options = (values: readonly string[]): Option<string>[] => values.map((v) => ({ value: v, label: v }));

/** Fields side by side where two fit the panel, else one a row. */
export const FIELD_ROW = "flex flex-wrap items-start gap-3 *:grow *:basis-32";

/** Shows the checker's message about a whole mapping or list, which no single field holds. */
export function Problem({ path }: { path: KeyPath }) {
  const error = useFieldError(path);
  return error ? <FieldError id={`themes-problem-${path.join("-")}`}>{error}</FieldError> : null;
}

export function Group({ title, path, children }: { title: string; path: KeyPath; children: ReactNode }) {
  return (
    <fieldset className="m-0 min-w-0 border-0 border-t-2 border-sand p-0 pt-2">
      <legend className="pr-2 font-display text-lg">{title}</legend>
      <div className={FIELD_ROW}>{children}</div>
      <Problem path={path} />
    </fieldset>
  );
}
