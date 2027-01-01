import { useState } from "react";
import { Badge } from "../components/common/Badge";
import { Button } from "../components/common/Button";
import { Dropdown } from "../components/common/Dropdown";
import { FormDialog } from "../components/common/FormDialog";
import { Hint } from "../components/common/Hint";
import { TextField } from "../components/common/TextField";
import type { ContentId } from "../../shared/ipc/content";
import { useShell } from "../shell/ShellContext";
import { errorMessage } from "../utils/errorMessage";
import { slugFrom } from "../../shared/edits/slug";
import type { ContentDocApi } from "./useContentDoc";
import type { ItemSelection } from "./useContentItems";

const ORIGIN = { stock: "Original", edited: "Changed by you", added: "Made by you" } as const;

/**
 * Which pet or theme, with Duplicate, Use on device and Reset or Delete. Without `selection` there is one item,
 * the one `doc` holds (the teas): its badges and Reset only.
 */
export function ItemPicker({ selection, doc }: { selection?: ItemSelection; doc: ContentDocApi }) {
  const { toast, confirm } = useShell();
  const [copyName, setCopyName] = useState<string | null>(null);
  const item = selection ? selection.items.find((i) => i.id === selection.selected) : doc.item;
  if (!item) return selection ? <Hint>{selection.error ?? `Looking for ${selection.kind}s`}</Hint> : null;

  const mayLeave = async () => !doc.dirty || confirm({
    title: "Drop your unsaved changes?", body: `"${item.name}" has changes that are not saved.`,
    confirmLabel: "Drop changes", cancelLabel: "Keep editing", danger: true,
  });
  const run = async (action: () => Promise<unknown>) => {
    try {
      await action();
      await selection?.refresh();
      return true;
    } catch (e) {
      toast("error", errorMessage(e));
      return false;
    }
  };

  const useOnDevice = () => run(async () => {
    await window.app.invoke("content:set-active", item.id);
    toast("success", `"${item.name}" is used the next time you build.`);
    void doc.validate();
  });

  const reset = async () => {
    const added = item.origin === "added";
    const ok = await confirm({
      title: added ? `Delete "${item.name}"?` : `Reset "${item.name}" to the original?`,
      body: added ? "It is removed for good." : "All your changes to it are lost.",
      confirmLabel: added ? "Delete" : "Reset", danger: true,
    });
    if (!ok) return;
    await run(async () => {
      await window.app.invoke("content:reset", item.id);
      if (!added) await doc.reload();
      void doc.validate();
    });
  };

  const duplicate = async (slug: string) => selection !== undefined && run(async () => {
    const id = await window.app.invoke("content:duplicate", item.id, slug);
    await selection.refresh();
    selection.select(id);
  });

  const choose = async (id: ContentId) => { if (id !== item.id && (await mayLeave())) selection?.select(id); };
  return (
    <div className="item-picker flex flex-wrap items-center gap-2">
      {selection && (
        <Dropdown label={`Choose a ${selection.kind}`} selected={item.id} buttonText={item.name} onSelect={(id) => void choose(id)}
          options={selection.items.map((i) => ({ value: i.id, label: i.active ? `${i.name} (on device)` : i.name }))} />
      )}
      <Badge variant="quiet">{ORIGIN[item.origin]}</Badge>
      {selection && item.active && <Badge variant="solid">On device</Badge>}
      {item.stockChanged && <Badge title="The original has been updated since you changed this one. Reset to get the new version.">Original updated</Badge>}
      <span className="ml-auto flex flex-wrap items-center gap-2">
        {selection && <>
          <Button variant="quiet" icon="copy" onClick={() => void mayLeave().then((ok) => { if (ok) setCopyName(`${item.name} copy`); })}>Duplicate</Button>
          <Button variant="quiet" icon="check" disabled={item.active} onClick={() => void useOnDevice()}>Use on device</Button>
        </>}
        <Button variant="quiet" icon={item.origin === "added" ? "trash" : "refresh"} disabled={item.origin === "stock"}
          onClick={() => void reset()}>{item.origin === "added" ? "Delete" : "Reset to original"}</Button>
      </span>
      {copyName !== null && (
        <FormDialog<string> title={`Duplicate "${item.name}"`} size="sm" saveLabel="Make the copy"
          invalid={!slugFrom(copyName)} patch={() => slugFrom(copyName)} onSave={duplicate} onClose={() => setCopyName(null)}>
          <TextField label="Name for the copy" value={copyName} onChange={setCopyName}
            error={slugFrom(copyName) ? undefined : "Start the name with a letter."} />
        </FormDialog>
      )}
    </div>
  );
}
