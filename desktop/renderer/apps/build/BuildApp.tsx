import { SectionHead } from "../../components/common/SectionHead";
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
import "./build.css";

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
    <div className="app-root build">
      <div className="build-sheet">
        <section>
          <SectionHead title="Build tools" />
          {tools.value
            ? <ToolsPanel model={toolsModel(tools.value, running)} onAction={toolsAction} />
            : <Waiting id="build-tools-load" error={tools.error} onRetry={tools.reload} />}
        </section>
        <section>
          <SectionHead title="Build" />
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
        </section>
        <section>
          <SectionHead title="Share your content" />
          <SharePanel />
        </section>
        {build.value && (
          <section>
            <SectionHead title="What gets built" />
            <SourcePanel workspace={build.value.workspace} />
          </section>
        )}
      </div>
    </div>
  );
}
