import { Button } from "../../components/common/Button";
import { FieldError } from "../../components/common/Field";
import { Hint } from "../../components/common/Hint";
import { ProgressBar } from "../../components/common/ProgressBar";
import type { ToolsActionId, ToolsModel } from "./toolsViewModel";

export function ToolsPanel({ model: m, onAction }: { model: ToolsModel; onAction(id: ToolsActionId): void }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="m-0 font-display text-2xl" role="status">{m.headline}</p>
      {m.lines.map((l) => <Hint key={l}>{l}</Hint>)}
      {m.progress && <ProgressBar label={m.headline} value={m.progress.percent} />}
      {m.progress?.text && <Hint>{m.progress.text}</Hint>}
      {m.detail && <Hint className="wrap-anywhere">{m.detail}</Hint>}
      {m.error && <FieldError id="build-tools-error">{m.error}</FieldError>}
      {m.sizeNote && <Hint>{m.sizeNote}</Hint>}
      {m.disk && <Hint>{m.disk}</Hint>}
      {m.actions.length > 0 && (
        <div className="flex flex-wrap items-center gap-3.5 p-[3px]">
          {m.actions.map((a) => (
            <Button key={a.id} size="md" variant={a.variant} disabled={a.disabled} onClick={() => onAction(a.id)}>{a.label}</Button>
          ))}
        </div>
      )}
    </div>
  );
}
