import { Button } from "../../components/common/Button";
import { FieldError } from "../../components/common/Field";
import { Hint } from "../../components/common/Hint";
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

// The padding is room for the buttons' borders.
const ACTIONS = "flex flex-wrap items-center gap-3.5 p-[3px]";

export function BuildPanel({ model: m, onBuild, onCancel, onSetUp, onOpenSection, onOpenDevice }: Props) {
  return (
    <>
      <div className={ACTIONS}>
        {/* Without the tools, setting them up is the one thing to do here: it leads, and Build steps back. */}
        {m.offerSetup && <Button size="lg" onClick={onSetUp}>Set up building</Button>}
        <Button size="lg" variant={m.offerSetup ? "quiet" : "primary"} className="min-w-44" icon="hammer" disabled={!m.canBuild}
          onClick={onBuild} aria-describedby={m.reason ? "build-reason" : undefined}>Build</Button>
        {m.running && <Button variant="quiet" size="lg" onClick={onCancel}>Cancel</Button>}
      </div>
      {m.reason && <Hint id="build-reason">{m.reason}</Hint>}
      <p className="m-0 flex items-center gap-3 font-display text-2xl" role="status">
        {m.running && <Spinner label="Building" />}
        <span>{m.phaseText}</span>
      </p>
      {(m.elapsed || m.compiled) && (
        <Hint>{[m.elapsed && `Time so far ${m.elapsed}`, m.compiled].filter(Boolean).join(" · ")}</Hint>
      )}
      {m.firstBuildNote && <Hint>{m.firstBuildNote}</Hint>}
      {m.error && <FieldError id="build-error">{m.error}</FieldError>}
      <ProblemList groups={m.problems} onOpen={onOpenSection} />
      {m.result === "ready" && (
        <div className={ACTIONS}>
          <StatusDot tone="success">Your firmware is ready</StatusDot>
          <Button onClick={onOpenDevice}>Go to Device</Button>
        </div>
      )}
      {m.result === "changed" && <StatusDot tone="muted">Your content changed since this build</StatusDot>}
    </>
  );
}
