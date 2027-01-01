import { useEffect, useState } from "react";
import { brand, type LinkKey } from "@tea-pet/brand";
import type { AppInfo } from "../../shared/ipc/app";
import { Button } from "../components/common/Button";
import { Field } from "../components/common/Field";
import { KeyValue, KeyValueList } from "../components/common/KeyValue";
import { ProgressBar } from "../components/common/ProgressBar";
import { useUpdate } from "../hooks/useUpdate";
import { useShell } from "../shell/ShellContext";
import { aboutStatus, updateBusy } from "../shell/updateViewModel";
import { CHANGELOG } from "../utils/changelog";
import { CREDITS } from "../utils/credits";
import { aboutProgress } from "./aboutModel";
import { SettingsCard } from "./SettingsCard";

const LINKS: { key: LinkKey; label: string }[] = [
  { key: "website", label: "Website" }, { key: "issues", label: "Report an issue" }, { key: "source", label: "Source code" },
];

export function AboutSection() {
  const [info, setInfo] = useState<AppInfo | null>(null);
  useEffect(() => {
    window.app.invoke("app:info").then(setInfo, (e: unknown) => console.warn("app:info failed:", e));
  }, []);
  const shell = useShell();
  const update = useUpdate();
  const checkNow = () => {
    void update.check().then((s) => { if (s?.release && !s.skipped) shell.openUpdate(); });
  };
  const progress = aboutProgress(update.state);
  const recent = CHANGELOG.slice(0, 3);

  return (
    <SettingsCard title="About">
      <Field stacked label={brand.name} hint={brand.tagline}>
        <KeyValueList className="min-w-0 flex-1">
          <KeyValue label="Version">{info?.version ?? CREDITS.version}</KeyValue>
          <KeyValue label="Electron">{info?.electron ?? "Not available"}</KeyValue>
          <KeyValue label="Chrome">{info?.chrome ?? "Not available"}</KeyValue>
        </KeyValueList>
      </Field>
      <Field stacked label="Updates">
        <div className="grid min-w-0 flex-1 gap-3">
          <p className="font-semibold" role="status">{aboutStatus(update.state, Date.now())}</p>
          {progress && <ProgressBar label={progress.label} value={progress.value} />}
          <div className="flex flex-wrap gap-3">
            <Button variant="quiet" disabled={!update.state || updateBusy(update.state)} onClick={checkNow}>Check for updates</Button>
            {update.state?.release && <Button variant="quiet" onClick={shell.openUpdate}>View update</Button>}
          </div>
        </div>
      </Field>
      <Field label="Links">
        {LINKS.map((l) => (
          <Button key={l.key} variant="link" onClick={() => { window.app.invoke("links:open", l.key).catch((e: unknown) => console.warn("links:open failed:", e)); }}>{l.label}</Button>
        ))}
      </Field>
      {recent.length > 0 && (
        <Field stacked label="Recent changes">
          <ul className="grid gap-1 font-semibold">
            {recent.map((c) => <li key={c.version}>{c.version}{c.date ? `, ${c.date}` : ""}</li>)}
          </ul>
        </Field>
      )}
      <Field stacked label="Credits" hint={brand.copyright}>
        {CREDITS.thirdParty.length > 0
          ? <ul className="grid gap-1 font-semibold">{CREDITS.thirdParty.map((t) => <li key={t}>{t}</li>)}</ul>
          : <span className="font-semibold text-muted">No third-party notices listed.</span>}
      </Field>
    </SettingsCard>
  );
}
