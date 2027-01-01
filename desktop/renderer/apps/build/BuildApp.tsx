import { PageHeader } from "../../components/common/PageHeader";
import { SectionCard } from "../../components/common/SectionCard";
import { useShell } from "../../shell/ShellContext";
import { BuildLog } from "./BuildLog";
import { BuildPanel } from "./BuildPanel";
import { buildModel, isRunning } from "./buildViewModel";
import { SharePanel } from "./SharePanel";
import { SourcePanel } from "./SourcePanel";
import { ToolsPanel } from "./ToolsPanel";
import { toolsModel } from "./toolsViewModel";
import { useBuild, useNow, useToolchain } from "./useBuildData";
import { useCall, useToolsActions } from "./useToolsActions";
import { Waiting } from "./Waiting";

// The gaps leave room for each card's border and the green step under it.
const COLUMN = "flex min-w-0 flex-col gap-7";

export default function BuildApp() {
  const { navigate } = useShell();
  const tools = useToolchain();
  const build = useBuild();
  const running = isRunning(build.value);
  const now = useNow(running);
  const call = useCall();
  const toolsAction = useToolsActions(tools.value);
  const model = build.value ? buildModel(build.value, tools.value, now) : null;

  return (
    <div className="app-root tufts @container overflow-y-auto">
      <div className="mx-auto flex max-w-[1120px] flex-col gap-6 px-7 pt-6 pb-8">
        <PageHeader title="Build" description="Turn your teas, pet and theme into firmware for your gadget." />
        <div className="grid grid-cols-1 items-start gap-7 @3xl:grid-cols-2">
          <div className={COLUMN}>
            <SectionCard title="Build tools">
              {tools.value
                ? <ToolsPanel model={toolsModel(tools.value, running)} onAction={toolsAction} />
                : <Waiting id="build-tools-load" error={tools.error} onRetry={tools.reload} />}
            </SectionCard>
            <SectionCard title="Build">
              <div className="flex flex-col gap-3">
                {model ? (
                  <BuildPanel
                    model={model}
                    onBuild={() => call(() => window.app.invoke("build:start"))}
                    onCancel={() => call(() => window.app.invoke("build:cancel"))}
                    onSetUp={() => toolsAction("setup-full")}
                    onOpenSection={(appId, recordId) => navigate({ type: "open", appId, recordId: recordId ?? undefined })}
                    onOpenDevice={() => navigate({ type: "open", appId: "device" })}
                  />
                ) : <Waiting id="build-load" error={build.error} onRetry={build.reload} />}
                <BuildLog lines={build.lines} warnings={model?.warnings} />
              </div>
            </SectionCard>
          </div>
          <div className={COLUMN}>
            <SectionCard title="Share your content">
              <SharePanel />
            </SectionCard>
            {build.value && (
              <SectionCard title="What gets built">
                <SourcePanel workspace={build.value.workspace} />
              </SectionCard>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
