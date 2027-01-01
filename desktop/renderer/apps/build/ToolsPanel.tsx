import { Button } from "../../components/common/Button";
import { FieldError } from "../../components/common/Field";
import { ProgressBar } from "../../components/common/ProgressBar";
import type { ToolsActionId, ToolsModel } from "./toolsViewModel";

export function ToolsPanel({ model: m, onAction }: { model: ToolsModel; onAction(id: ToolsActionId): void }) {
  return (
    <>
      <p className="build-headline" role="status">{m.headline}</p>
      {m.lines.map((l) => <p key={l} className="hint">{l}</p>)}
      {m.progress && <ProgressBar label={m.headline} value={m.progress.percent} />}
      {m.progress?.text && <p className="hint">{m.progress.text}</p>}
      {m.detail && <p className="hint build-detail">{m.detail}</p>}
      {m.error && <FieldError id="build-tools-error">{m.error}</FieldError>}
      {m.sizeNote && <p className="hint">{m.sizeNote}</p>}
      {m.disk && <p className="hint">{m.disk}</p>}
      {m.actions.length > 0 && (
        <div className="btn-row">
          {m.actions.map((a) => (
            <Button key={a.id} variant={a.variant} disabled={a.disabled} onClick={() => onAction(a.id)}>{a.label}</Button>
          ))}
        </div>
      )}
    </>
  );
}
