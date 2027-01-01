import { useState } from "react";
import { Button } from "../../components/common/Button";
import { EmptyState } from "../../components/common/EmptyState";
import { EditorFrame, ItemPicker, useContentDoc } from "../../content";
import { useShell } from "../../shell/ShellContext";
import { TeaDetail } from "./TeaDetail";
import { TeaList } from "./TeaList";
import { TeaPreview } from "./TeaPreview";
import { addTea, duplicateTea, moveTea, readTeas, removeTea, teaTitle } from "../../../shared/edits/teas";

const COMMANDS = { save: "teas.save", undo: "teas.undo", redo: "teas.redo" };

export default function TeasApp() {
  const doc = useContentDoc("teas", COMMANDS);
  const { confirm } = useShell();
  const [chosen, setChosen] = useState(0);
  const teas = doc.value === undefined ? [] : readTeas(doc.value);
  const selected = Math.max(0, Math.min(chosen, (teas?.length ?? 0) - 1));
  const tea = teas?.[selected];

  const change = (fn: (text: string) => string, next: number) => {
    if (doc.edit(fn)) setChosen(next);
  };
  const add = () => change(addTea, teas?.length ?? 0);
  const remove = async () => {
    if (!tea) return;
    const ok = await confirm({ title: `Delete ${teaTitle(tea)}?`, body: "Undo brings it back.", confirmLabel: "Delete", danger: true });
    if (ok) change((t) => removeTea(t, selected), Math.max(0, selected - 1));
  };

  const body = () => {
    if (!teas) return <EmptyState icon="warning" title="The list of teas can't be read" body="The file's teas entry is not a list." />;
    if (!tea) {
      return <EmptyState icon="cup" title="No teas yet" body="Add a tea with its water temperature and steep times."
        action={<Button icon="plus" onClick={add}>Add a tea</Button>} />;
    }
    // Container queries, not screen widths: the sidebar opens and closes.
    return (
      <div className="@container p-5">
        <div className="grid items-start gap-6 pb-2 @2xl:grid-cols-[17rem_minmax(0,1fr)]">
          <TeaList teas={teas} selected={selected} onSelect={setChosen} onAdd={add} onDelete={() => void remove()}
            onDuplicate={() => change((t) => duplicateTea(t, selected), selected + 1)}
            onMove={(to) => change((t) => moveTea(t, selected, to), to)} />
          <div className="teas-detail @container min-w-0">
            <div className="grid items-start gap-6 @2xl:grid-cols-[minmax(0,1fr)_auto]">
              <TeaDetail key={selected} doc={doc} index={selected} tea={tea} />
              <TeaPreview tea={tea} index={selected} count={teas.length} />
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <EditorFrame title="Teas" doc={doc} commands={COMMANDS} picker={<ItemPicker doc={doc} />}>
      <div className="tufts min-h-full">{body()}</div>
    </EditorFrame>
  );
}
