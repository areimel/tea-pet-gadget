import { useEffect, useState } from "react";
import type { CliInfo } from "../../shared/ipc/app";
import { Button } from "../components/common/Button";
import { CopyField } from "../components/common/CopyField";
import { Field } from "../components/common/Field";
import { Segmented } from "../components/common/Segmented";

function openPage(): void {
  window.app.invoke("links:open", "cli").catch((e: unknown) => console.warn("links:open failed:", e));
}

/** The `tea-pet` command line: what it is, and what to hand to an AI assistant. */
export function CliSection() {
  const [info, setInfo] = useState<CliInfo | null>(null);
  const [failed, setFailed] = useState(false);
  const [chosen, setChosen] = useState("claude-code");
  useEffect(() => {
    window.app.invoke("app:cli-info").then(setInfo, (e: unknown) => {
      console.warn("app:cli-info failed:", e);
      setFailed(true);
    });
  }, []);
  const client = info?.clients.find((c) => c.id === chosen) ?? info?.clients[0];

  return (
    <section className="settings-section" aria-labelledby="set-cli">
      <h2 id="set-cli">Command line</h2>
      <p className="cli-intro">
        Everything this app does can also be done by typing commands, or by an AI assistant on your behalf.
        It is for people who like a terminal or use an assistant; you do not need it to use the app.
      </p>
      {failed && <p className="settings-note is-error" role="alert">Could not work out how to run the command line. Close the app and try again.</p>}
      {!info && !failed && <p className="settings-muted">Loading</p>}
      {info && client && (
        <>
          <Field label="Run it" hint="Type this in a terminal (PowerShell on Windows), followed by what you want done.">
            <div className="cli-stack">
              <CopyField label="Command" value={info.command} />
            </div>
          </Field>
          <Field label="An assistant that runs commands" hint="Such as Claude Code.">
            <div className="cli-stack">
              <p>Tell your assistant this:</p>
              <CopyField label="Instruction for your assistant" value={`Run \`${info.guideCommand}\` and follow the guide it prints.`} />
            </div>
          </Field>
          <Field label="An assistant that uses MCP" hint="MCP is a way for an assistant to use other programs. Choose yours.">
            <div className="cli-stack">
              <Segmented label="Assistant" value={client.id} onChange={setChosen}
                options={info.clients.map((c) => ({ value: c.id, label: c.label }))} />
              <p>{client.where}</p>
              <CopyField label="Settings for your assistant" value={client.config} />
            </div>
          </Field>
          <Field label="Commands to try" hint={info.installedOnPath ? undefined : "Where a command starts with tea-pet, type the whole command above in its place."}>
            <ul className="cli-examples">
              {info.firstCommands.map((c) => <li key={c.name}>{c.summary}<code>{c.example}</code></li>)}
            </ul>
          </Field>
        </>
      )}
      <Field label="More" hint="Installing to the device from the command line has not been tried on a real device yet.">
        <Button variant="link" onClick={openPage}>Open the command line page</Button>
      </Field>
    </section>
  );
}
