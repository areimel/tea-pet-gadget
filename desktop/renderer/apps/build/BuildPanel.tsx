import { Button } from "../../components/common/Button";
import { FieldError } from "../../components/common/Field";
import { Spinner } from "../../components/common/Spinner";
import { StatusDot } from "../../components/common/StatusDot";
import type { SectionId } from "../../content/itemRoute";
import type { BuildModel } from "./buildViewModel";
import { ProblemList } from "./ProblemList";

interface Props {
  model: BuildModel;
  onBuild(): void;
  onCancel(): void;
  onSetUp(): void;
  onOpenSection(section: SectionId, recordId: string | null): void;
  onOpenDevice(): void;
}

export function BuildPanel({ model: m, onBuild, onCancel, onSetUp, onOpenSection, onOpenDevice }: Props) {
  return (
    <>
      <div className="btn-row">
        <Button className="build-button" icon="hammer" disabled={!m.canBuild} onClick={onBuild}
          aria-describedby={m.reason ? "build-reason" : undefined}>Build</Button>
        {m.running && <Button variant="quiet" onClick={onCancel}>Cancel</Button>}
        {m.offerSetup && <Button variant="quiet" onClick={onSetUp}>Set up building</Button>}
      </div>
      {m.reason && <p id="build-reason" className="hint">{m.reason}</p>}
      <p className="build-status" role="status">
        {m.running && <Spinner label="Building" />}
        <span className="build-headline">{m.phaseText}</span>
      </p>
      {(m.elapsed || m.compiled) && (
        <p className="hint">{[m.elapsed && `Time so far ${m.elapsed}`, m.compiled].filter(Boolean).join(" · ")}</p>
      )}
      {m.firstBuildNote && <p className="hint">{m.firstBuildNote}</p>}
      {m.error && <FieldError id="build-error">{m.error}</FieldError>}
      <ProblemList groups={m.problems} onOpen={onOpenSection} />
      {m.result === "ready" && (
        <div className="btn-row">
          <StatusDot tone="success">Your firmware is ready</StatusDot>
          <Button onClick={onOpenDevice}>Go to Device</Button>
        </div>
      )}
      {m.result === "changed" && <StatusDot tone="muted">Your content changed since this build</StatusDot>}
    </>
  );
}
