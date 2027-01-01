import { useEffect, useState } from "react";
import { Hint } from "../../components/common/Hint";
import { SectionCard } from "../../components/common/SectionCard";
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
    <SectionCard title="About the pictures">
      <div className="flex flex-col gap-3">
        <Hint>
          The art that comes with the app (Sprout Lands, by Cup Nooble) is for non-commercial use only, and its credit
          must stay with it. If you replace it with your own art, the credit note should say who made yours. This app
          can't edit the note yet.
        </Hint>
        {id && note?.id === id && <pre className="max-h-56 overflow-auto text-sm whitespace-pre-wrap">{note.text}</pre>}
      </div>
    </SectionCard>
  );
}
