import { useLayoutEffect, useRef, useState } from "react";
import { Button } from "../../components/common/Button";
import { Hint } from "../../components/common/Hint";
import { isAtBottom } from "./logModel";

/** The build's output, hidden until asked for. It follows new lines unless the user has scrolled up. */
export function BuildLog({ lines, warnings = [] }: { lines: readonly string[]; warnings?: readonly string[] }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLPreElement>(null);
  const follow = useRef(true);

  useLayoutEffect(() => {
    if (open && follow.current && box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [open, lines]);

  const toggle = () => { follow.current = true; setOpen((o) => !o); };

  return (
    <>
      <div className="btn-row">
        <Button variant="link" aria-expanded={open} onClick={toggle}>{open ? "Hide details" : "Show details"}</Button>
      </div>
      {open && warnings.map((w, i) => <Hint key={`${i} ${w}`} className="wrap-anywhere">{w}</Hint>)}
      {open && (
        <pre ref={box} tabIndex={0} role="region" aria-label="Build details"
          className="dusk m-0 h-64 overflow-auto bg-dusk p-3 font-mono text-xs whitespace-pre-wrap text-dusk-text select-text wrap-anywhere"
          onScroll={(e) => { follow.current = isAtBottom(e.currentTarget); }}>
          {lines.length ? lines.join("\n") : "Nothing to show yet."}
        </pre>
      )}
    </>
  );
}
