import { useEffect, useState } from "react";
import type { ContentItem } from "../../../shared/ipc/content";

const FILE = "CREDITS.md";

/** The pet's credit note, read only, under what it means for the pictures. */
export function CreditNote({ item }: { item: ContentItem | null }) {
  const id = item?.otherDocuments.includes(FILE) ? item.id : null;
  const [note, setNote] = useState<{ id: string; text: string } | null>(null);
  useEffect(() => {
    if (!id) return;
    let live = true;
    window.app.invoke("content:read-other", id, FILE).then(
      (text) => { if (live) setNote({ id, text }); },
      (e: unknown) => console.warn("content:read-other failed:", e),
    );
    return () => { live = false; };
  }, [id]);
  return (
    <section className="pets-credit" aria-label="Picture licence">
      <h4>About the pictures</h4>
      <p className="hint">
        The art that comes with the app (Sprout Lands, by Cup Nooble) is for non-commercial use only, and its credit
        must stay with it. If you replace it with your own art, the credit note should say who made yours. This app
        can't edit the note yet.
      </p>
      {id && note?.id === id && <pre>{note.text}</pre>}
    </section>
  );
}
