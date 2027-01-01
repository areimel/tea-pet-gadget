// Small components the foundations entries share. Not an entry file, so it lives beside entries/, not in it.
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

/** What each custom property resolves to, as the raw CSS text: "13px", "#f6f0d8". */
export function useTokenValues(names: readonly string[]): [React.RefObject<HTMLDivElement | null>, Record<string, string>] {
  const ref = useRef<HTMLDivElement>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const key = names.join(",");   // callers build `names` afresh each render: depend on its content, not its identity
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const cs = getComputedStyle(el);
    setValues(Object.fromEntries(key.split(",").map((n) => [n, cs.getPropertyValue(`--${n}`).trim()])));
  }, [key]);
  return [ref, values];
}

/** A token name in mono with its resolved value beside it, e.g. `--text-sm  13px`. */
export function TokenName({ name, value }: { name: string; value?: string }) {
  return (
    <span className="styleguide-token">
      <code>--{name}</code>
      {value !== undefined && <span className="styleguide-token-value">{value}</span>}
    </span>
  );
}

/** Rows of `name, value` for tokens that are not colours. `draw` adds a sample to the row. */
export function TokenRows({ names, draw }: { names: readonly string[]; draw?: (name: string) => ReactNode }) {
  const [ref, values] = useTokenValues(names);
  return (
    <div className="styleguide-token-rows" ref={ref}>
      {names.map((n) => (
        <div key={n} className="styleguide-token-row">
          <TokenName name={n} value={values[n]} />
          {draw && <div className="styleguide-token-draw">{draw(n)}</div>}
        </div>
      ))}
    </div>
  );
}

export interface SwatchSpec { name: string; role: string }

/** A grid of colour swatches, each with its Tailwind name, value and job. `name` is the token without `--color-`. */
export function ColourSwatches({ tokens }: { tokens: readonly SwatchSpec[] }) {
  const [ref, values] = useTokenValues(tokens.map((t) => `color-${t.name}`));
  return (
    <div className="styleguide-swatches" ref={ref}>
      {tokens.map((t) => (
        <figure key={t.name} className="styleguide-swatch">
          <div className="styleguide-swatch-chip"><span style={{ background: `var(--color-${t.name})` }} /></div>
          <figcaption>
            <code>{t.name}</code>
            <span className="styleguide-swatch-hex">{values[`color-${t.name}`]}</span>
            <span className="styleguide-swatch-role">{t.role}</span>
          </figcaption>
        </figure>
      ))}
    </div>
  );
}
