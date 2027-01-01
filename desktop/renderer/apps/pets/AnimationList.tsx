import { useState } from "react";
import { Button } from "../../components/common/Button";
import { FormDialog } from "../../components/common/FormDialog";
import { List, ListRow } from "../../components/common/List";
import { SectionCard } from "../../components/common/SectionCard";
import { TextField } from "../../components/common/TextField";
import { useShell } from "../../shell/ShellContext";
import type { ContentDocApi } from "../../content";
import { addAnimation, deleteAnimation, renameAnimation } from "../../../shared/edits/petsEdits";
import type { Animation } from "../../../shared/edits/pets";

interface Props { doc: ContentDocApi; animations: Animation[]; selected: string | null; onSelect(name: string | null): void }

const summary = (a: Animation) =>
  `${a.frames.length} ${a.frames.length === 1 ? "frame" : "frames"}, ${String(a.fps ?? "?")} per second, ${a.loop ? "repeats" : "plays once"}`;

export function AnimationList({ doc, animations, selected, onSelect }: Props) {
  const { confirm } = useShell();
  /** The open name dialog: a new animation, or renaming `from`. */
  const [naming, setNaming] = useState<{ from: string | null; name: string } | null>(null);
  const typed = naming?.name.trim() ?? "";
  const taken = animations.some((a) => a.name === typed && a.name !== naming?.from);

  const save = async (name: string) => {
    const from = naming?.from ?? null;
    const done = doc.edit((t) => (from === null ? addAnimation(t, name) : renameAnimation(t, from, name)));
    if (done) onSelect(name);
    return done;
  };
  const remove = async (name: string) => {
    const ok = await confirm({
      title: `Delete the animation "${name}"?`,
      body: "Reactions that use it go back to \"Same as waiting\". Undo brings it back.",
      confirmLabel: "Delete", danger: true,
    });
    if (ok && doc.edit((t) => deleteAnimation(t, name))) onSelect(null);
  };

  return (
    <SectionCard title="Animations">
      <div className="flex flex-col gap-3">
        <List label="Animations">
          {animations.map((a) => (
            <ListRow key={a.name} title={a.name} secondary={summary(a)} selected={a.name === selected} onSelect={() => onSelect(a.name)} />
          ))}
        </List>
        <div className="btn-row">
          <Button variant="quiet" icon="plus" onClick={() => setNaming({ from: null, name: "" })}>Add</Button>
          <Button variant="quiet" disabled={!selected} onClick={() => selected && setNaming({ from: selected, name: selected })}>Rename</Button>
          <Button variant="quiet" icon="trash" disabled={!selected} onClick={() => selected && void remove(selected)}>Delete</Button>
        </div>
        {naming && (
          <FormDialog<string> title={naming.from === null ? "Add an animation" : `Rename "${naming.from}"`} size="sm"
            saveLabel={naming.from === null ? "Add" : "Rename"} invalid={!typed || taken}
            patch={() => (typed === naming.from ? null : typed)} onSave={save} onClose={() => setNaming(null)}>
            <TextField label="Name" value={naming.name} onChange={(name) => setNaming({ ...naming, name })}
              error={taken ? "There is already an animation with this name." : undefined} />
          </FormDialog>
        )}
      </div>
    </SectionCard>
  );
}
