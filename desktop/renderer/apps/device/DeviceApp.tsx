import { useState, useSyncExternalStore } from "react";
import type { ImageSource } from "../../../shared/firmware/imageSet";
import { Button } from "../../components/common/Button";
import { Checkbox } from "../../components/common/Checkbox";
import { KeyValue, KeyValueList } from "../../components/common/KeyValue";
import { Segmented } from "../../components/common/Segmented";
import { useNavigationGuard, useShell } from "../../shell/ShellContext";
import { session } from "./deviceSession";
import { GUARD_MESSAGE, canInstall, detailRows, percent, versionText } from "./deviceView";
import { installWithConfirm } from "./flashModel";
import { InstallStatus } from "./InstallStatus";
import { useImageSets } from "./useImageSets";
import "./device.css";

const SOURCES: { value: ImageSource; label: string }[] = [
  { value: "stock", label: "Official release" },
  { value: "local", label: "My build" },
];

export default function DeviceApp() {
  const state = useSyncExternalStore(session.subscribe, session.get);
  const { sets, fetching, progress, error, fetchStock } = useImageSets();
  const [source, setSource] = useState<ImageSource>("stock");
  const [erase, setErase] = useState(false);
  const { confirm } = useShell();
  const running = state.status === "running";
  const set = sets[source];
  useNavigationGuard(running ? GUARD_MESSAGE : null);

  const install = () => {
    if (!set) return;
    void installWithConfirm(set, erase, confirm, (chosen, wipe) => {
      setErase(false);
      session.start(chosen, wipe);
    });
  };

  return (
    <div className="app-root device">
      <div className="device-column">
        <p>Plug in your {__PROJECT__.board.label} with a USB cable, choose what to install, then press Install.</p>
        <Segmented label="What to install" options={SOURCES} value={source} onChange={setSource} />
        <p>{versionText(source, set)}</p>
        {source === "stock" && (
          <div className="btn-row">
            <Button variant="quiet" onClick={fetchStock} disabled={fetching || running}>Check for the latest</Button>
            {fetching && (
              <progress className="device-bar" aria-label="Download progress"
                max={100} value={progress?.total ? percent(progress.received / progress.total) : undefined} />
            )}
          </div>
        )}
        {error && <p className="device-error" role="alert">{error}</p>}
        <Checkbox label="Erase everything first" checked={erase} onChange={setErase} disabled={running} />
        <p className="device-note">
          {erase
            ? "Erasing deletes the saved WiFi, tea and mute settings."
            : "A normal install keeps your saved WiFi, tea and mute settings."}
        </p>
        <div className="btn-row">
          <Button onClick={install} disabled={!canInstall(state, set, fetching)}>Install</Button>
        </div>
        {state.status !== "idle" && <InstallStatus state={state} />}
        {set && (
          <details>
            <summary>Details</summary>
            <KeyValueList>
              {detailRows(set).map((r) => <KeyValue key={r.label} label={r.label}>{r.value}</KeyValue>)}
            </KeyValueList>
          </details>
        )}
        <p className="device-note">
          Device not found? Try another cable or USB port. On Linux, install the app from its package (it sets up USB access)
          or add yourself to the “dialout” group, then sign out and in again.
        </p>
      </div>
    </div>
  );
}
