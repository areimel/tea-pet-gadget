/** What differs from the last install, and the one button that puts it on the gadget. */
import { Badge } from "../components/common/Badge";
import { Button } from "../components/common/Button";
import { Hint } from "../components/common/Hint";
import { Icon } from "../components/common/Icon";
import { IconButton } from "../components/common/IconButton";
import { SectionCard } from "../components/common/SectionCard";
import { useNow } from "../apps/build/useBuildData";
import { buildAndInstall, useBuildAndInstall } from "../apps/device/buildAndInstall";
import { buildAndInstallView } from "../apps/device/buildAndInstallModel";
import { useContentItems } from "../content/useContentItems";
import { useChanges } from "../hooks/useBaseline";
import { useShell } from "../shell/ShellContext";
import { cn } from "../utils/cn";
import { changesModel, type ChangeRow } from "./changesModel";
import { InstallButtons, InstallOutcome, InstallProgress } from "./InstallFlow";
import type { HomeTeas } from "./useHomeTeas";

function Row({ row, home }: { row: ChangeRow; home: HomeTeas }) {
  const { navigate } = useShell();
  const open = row.kind === "item" ? row.open : null;
  return (
    <li className="flex min-h-[42px] flex-none items-center gap-2.5 border-b-2 border-sand">
      <span className="min-w-0 flex-1 font-bold wrap-anywhere">{row.what}</span>
      {row.kind === "tea" && (
        <>
          <span className="font-semibold text-muted">{row.from}</span>
          <span role="img" aria-label="changed to" className="text-muted"><Icon name="chevronRight" size={12} /></span>
          <span className="min-w-11 font-extrabold">{row.to}</span>
          {row.undo
            ? <IconButton icon="undo" label={`Undo ${row.what}`} onClick={() => home.edit(row.undo!)} />
            : <span className="size-control-sm flex-none" />}
        </>
      )}
      {open && (
        <Button variant="link" onClick={() => navigate({ type: "open", appId: open.appId, recordId: open.recordId ?? undefined })}>
          Open<span className="visually-hidden"> {row.what}</span>
        </Button>
      )}
    </li>
  );
}

export function ChangesCard({ home }: { home: HomeTeas }) {
  const { baseline, changes } = useChanges(home.text);
  const { items } = useContentItems();
  const flow = useBuildAndInstall();
  const now = useNow(flow.status === "building");
  const view = buildAndInstallView(flow, now);
  const model = changesModel({
    baseline, changes, known: home.text !== null, status: flow.status,
    names: new Map(items.map((i) => [i.id, i.name])),
  });
  const stopped = !view.working && flow.status !== "idle";
  // The build reads the file, so what is on screen is written first; a failed save would build older teas.
  const start = () => {
    home.saveNow();
    buildAndInstall.start();
  };

  return (
    <SectionCard title={model.title} aside={model.badge && <Badge>{model.badge}</Badge>}
      footer={<>
        <InstallButtons buttons={view.buttons} onStart={start}
          startDisabled={model.nothingToInstall || home.saveState === "failed"} />
        {flow.status === "idle" && <Hint>Keeps your WiFi and mute settings.</Hint>}
      </>}>
      <div className="flex min-w-0 flex-col gap-3">
        {stopped && <InstallOutcome view={view} />}
        <div className={cn("flex max-h-[126px] min-h-[84px] flex-col overflow-y-auto p-[3px]",
          (view.working || model.rows.length === 0) && "justify-center")}>
          {view.working ? <InstallProgress view={view} installing={flow.status === "installing"} />
            : model.rows.length > 0 ? (
              <ul className="m-0 list-none p-0">{model.rows.map((row) => <Row key={row.key} row={row} home={home} />)}</ul>
            ) : <p className="font-semibold text-muted">{model.empty}</p>}
        </div>
        {model.sourceNote && <Hint>{model.sourceNote}</Hint>}
      </div>
    </SectionCard>
  );
}
