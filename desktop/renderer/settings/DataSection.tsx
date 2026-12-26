import { useState } from "react";
import { Button } from "../components/common/Button";
import { Field } from "../components/common/Field";
import { useShell } from "../shell/ShellContext";

/** Show the data folder and reset. Each action says what happened in a toast, with the same words as its button. */
export function DataSection() {
  const { confirm, toast } = useShell();
  const [busy, setBusy] = useState(false);

  async function run(task: () => Promise<void>, failure: string): Promise<void> {
    setBusy(true);
    try { await task(); } catch (e) {
      console.error(failure, e);
      toast("error", failure);
    } finally { setBusy(false); }
  }

  const showFolder = () => run(() => window.app.invoke("data:show-folder"), "Could not open the data folder. Open it from your file manager instead.");

  const reset = () => run(async () => {
    const ok = await confirm({
      title: "Reset all data", confirmLabel: "Reset all data", danger: true,
      body: "This permanently deletes your settings. The window size and position and the log files are kept. It cannot be undone.",
    });
    if (!ok) return;
    await window.app.invoke("data:reset");
    toast("success", "Data reset");
  }, "Could not reset your data. Close the app and try again.");

  return (
    <section className="settings-section" aria-labelledby="set-data">
      <h2 id="set-data">Data</h2>
      <Field label="Data folder" hint="Where this app keeps its files on this computer.">
        <Button variant="quiet" icon="external" disabled={busy} onClick={showFolder}>Show data folder</Button>
      </Field>
      <Field label="Reset" hint="Puts every setting back to its default.">
        <Button variant="danger" icon="trash" disabled={busy} onClick={reset}>Reset all data</Button>
      </Field>
    </section>
  );
}
