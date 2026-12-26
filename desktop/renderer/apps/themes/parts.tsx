/** Small pieces the three panels share. */
import type { ReactNode } from "react";
import { FieldError } from "../../components/common/Field";
import type { Option } from "../../components/common/Dropdown";
import { useFieldError } from "../../content";
import type { KeyPath } from "../../../shared/yaml";

export const options = (values: readonly string[]): Option<string>[] => values.map((v) => ({ value: v, label: v }));

/** Shows the checker's message about a whole mapping or list, which no single field holds. */
export function Problem({ path }: { path: KeyPath }) {
  const error = useFieldError(path);
  return error ? <FieldError id={`themes-problem-${path.join("-")}`}>{error}</FieldError> : null;
}

export function Group({ title, path, children }: { title: string; path: KeyPath; children: ReactNode }) {
  return (
    <fieldset className="themes-group">
      <legend>{title}</legend>
      <div className="form-grid">{children}</div>
      <Problem path={path} />
    </fieldset>
  );
}
