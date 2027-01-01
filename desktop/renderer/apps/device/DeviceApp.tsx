import { useState, useSyncExternalStore } from "react";
import type { ImageSource } from "../../../shared/firmware/imageSet";
import { installWithConfirm } from "../../../shared/flash/flashModel";
import { Button } from "../../components/common/Button";
import { Card } from "../../components/common/Card";
import { Checkbox } from "../../components/common/Checkbox";
import { Hint } from "../../components/common/Hint";
import { Icon, type IconName } from "../../components/common/Icon";
import { KeyValue, KeyValueList } from "../../components/common/KeyValue";
import { Notice } from "../../components/common/Notice";
import { PageHeader } from "../../components/common/PageHeader";
import { ProgressBar } from "../../components/common/ProgressBar";
import { SectionCard } from "../../components/common/SectionCard";
import { useShell } from "../../shell/ShellContext";
import { session } from "./deviceSession";
import { canInstall, detailRows, percent, versionText } from "./deviceView";
import { InstallStatus } from "./InstallStatus";
import { useImageSets } from "./useImageSets";

const SOURCES: { value: ImageSource; label: string; icon: IconName }[] = [
  { value: "stock", label: "Official release", icon: "cup" },
  { value: "local", label: "My build", icon: "hammer" },
];

const TILE = "press flex h-[52px] items-center gap-2.5 border-0 bg-transparent px-3 text-left font-extrabold "
  + "shadow-[inset_0_0_0_2px_var(--color-sand)] hover:bg-tile-hover "
  + "aria-pressed:bg-amber-selected aria-pressed:shadow-[inset_0_0_0_3px_var(--color-bark)]";

export default function DeviceApp() {
  const state = useSyncExternalStore(session.subscribe, session.get);
  const { sets, fetching, progress, error, fetchStock } = useImageSets();
  const [source, setSource] = useState<ImageSource>("stock");
  const [erase, setErase] = useState(false);
  const { confirm } = useShell();
  const running = state.status === "running";
  const set = sets[source];

  const install = () => {
    if (!set) return;
    void installWithConfirm(set, erase, confirm, (chosen, wipe) => {
      setErase(false);
      session.start(chosen, wipe);
    });
  };

  return (
    <div className="app-root tufts overflow-auto">
      <div className="mx-auto flex max-w-[640px] flex-col gap-6 p-6">
        <PageHeader title="Device"
          description={`Plug in your ${__PROJECT__.board.label} with a USB cable, choose what to install, then press Install.`} />
        <SectionCard title="Install firmware">
          <div className="flex flex-col items-start gap-3">
            <div role="group" aria-label="What to install" className="grid grid-cols-2 gap-3 self-stretch">
              {SOURCES.map((s) => (
                <button key={s.value} type="button" className={TILE} aria-pressed={source === s.value} onClick={() => setSource(s.value)}>
                  <Icon name={s.icon} size={24} />
                  {s.label}
                </button>
              ))}
            </div>
            <p className="font-bold">{versionText(source, set)}</p>
            {source === "stock" && (
              <>
                <Button variant="quiet" onClick={fetchStock} disabled={fetching || running}>Check for the latest</Button>
                {fetching && (
                  <ProgressBar label="Download progress" value={progress?.total ? percent(progress.received / progress.total) : null} />
                )}
              </>
            )}
            {error && <Notice tone="danger" role="alert" className="self-stretch">{error}</Notice>}
            <div className="flex flex-col items-start gap-1">
              <Checkbox label="Erase everything first" checked={erase} onChange={setErase} disabled={running} />
              <Hint>
                {erase
                  ? "Erasing deletes the saved WiFi, tea and mute settings."
                  : "A normal install keeps your saved WiFi, tea and mute settings."}
              </Hint>
            </div>
            {/* The button's border is drawn outside it. */}
            <div className="p-[3px]">
              <Button size="lg" onClick={install} disabled={!canInstall(state, set, fetching)}>Install</Button>
            </div>
          </div>
        </SectionCard>
        {state.status !== "idle" && <InstallStatus state={state} />}
        {set && (
          <Card as="div">
            <details>
              <summary className="cursor-pointer font-display text-2xl">Details</summary>
              <KeyValueList className="mt-3">
                {detailRows(set).map((r) => <KeyValue key={r.label} label={r.label}>{r.value}</KeyValue>)}
              </KeyValueList>
            </details>
          </Card>
        )}
        <Hint tone="onGround">
          Device not found? Try another cable or USB port. On Linux, install the app from its package (it sets up USB access)
          or add yourself to the “dialout” group, then sign out and in again.
        </Hint>
      </div>
    </div>
  );
}
