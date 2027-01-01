/**
 * Saving the user's content to one file and loading it again. No editor is open while this is on screen (leaving a
 * changed one asks first and drops the changes), so loading cannot overwrite unsaved edits.
 */
import { useRef, useState } from "react";
import { Button } from "../../components/common/Button";
import { Hint } from "../../components/common/Hint";
import { useCommandHandlers, useShell } from "../../shell/ShellContext";
import { errorMessage } from "../../utils/errorMessage";
import { SAVE_NOTICE } from "../../../shared/edits/notice";
import { loadedText } from "./shareModel";

export function SharePanel() {
  const { toast, confirm } = useShell();
  const [loaded, setLoaded] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);

  const run = async (action: () => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      await action();
    } catch (e) {
      toast("error", errorMessage(e));
    }
    running.current = false;
    setBusy(false);
  };

  const save = () => run(async () => {
    if (!(await confirm(SAVE_NOTICE))) return;
    if ((await window.app.invoke("content:export")).saved) toast("success", "Your content was saved to the file.");
  });

  const load = () => run(async () => {
    setLoaded(null);
    const result = await window.app.invoke("content:import");
    if (result.imported) setLoaded(loadedText(result.items, await window.app.invoke("content:list")));
  });

  useCommandHandlers({ "build.saveContent": () => void save(), "build.loadContent": () => void load() });

  return (
    <div className="flex flex-col gap-3">
      <Hint>
        One file holds the teas, pets and themes you have changed or made, to keep a copy or to share with someone.
      </Hint>
      <div className="flex flex-wrap items-center gap-3.5 p-[3px]">
        <Button size="md" icon="save" disabled={busy} onClick={() => void save()}>Save my content to a file…</Button>
        <Button size="md" variant="quiet" disabled={busy} onClick={() => void load()}>Load content from a file…</Button>
      </div>
      <Hint role="status">{loaded}</Hint>
    </div>
  );
}
