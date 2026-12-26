import { useEffect, useRef, useState } from "react";
import { Button } from "./Button";
import { TextArea } from "./TextArea";

/** Text to take somewhere else, in a read-only box, with a button that copies all of it. */
export function CopyField({ label, value }: { label: string; value: string }) {
  const box = useRef<HTMLTextAreaElement>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => setCopied(false), [value]);

  // The page may not write the clipboard itself: the text is selected, and main runs the Edit menu's Copy.
  const copy = () => {
    box.current?.focus();
    box.current?.select();
    window.app.invoke("window:run", "copy").then(() => setCopied(true), (e: unknown) => console.warn("Copy failed:", e));
  };

  return (
    <div className="copy-field">
      <TextArea ref={box} label={label} hideLabel mono readOnly rows={1} spellCheck={false} value={value} onChange={() => {}} />
      <div className="copy-field-actions">
        <Button variant="quiet" icon="copy" aria-label={`Copy: ${label}`} onClick={copy}>Copy</Button>
        <span role="status">{copied ? "Copied" : ""}</span>
      </div>
    </div>
  );
}
