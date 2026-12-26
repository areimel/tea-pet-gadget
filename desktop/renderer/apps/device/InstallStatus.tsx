import { StatusDot, type StatusTone } from "../../components/common/StatusDot";
import { SectionHead } from "../../components/common/SectionHead";
import { successText } from "../../../shared/flash/flashModel";
import { percent, progressText, stepViews, type StepStatus } from "./deviceView";
import type { InstallState } from "../../../shared/flash/flashModel";

const LOOK: Record<StepStatus, { tone: StatusTone; word: string }> = {
  done: { tone: "success", word: "Done" },
  current: { tone: "accent", word: "Working" },
  failed: { tone: "danger", word: "Stopped" },
  waiting: { tone: "muted", word: "Waiting" },
};

/** Where the install is, what went wrong, and what to expect when it worked. */
export function InstallStatus({ state }: { state: InstallState }) {
  return (
    <section className="device-status" aria-labelledby="device-progress">
      <SectionHead title="Progress" id="device-progress" />
      <ol className="device-steps">
        {stepViews(state).map((s) => (
          <li key={s.id} className={`device-step is-${s.status}`} aria-current={s.status === "current" ? "step" : undefined}>
            <span>{s.label}</span>
            <StatusDot tone={LOOK[s.status].tone}>{LOOK[s.status].word}</StatusDot>
          </li>
        ))}
      </ol>
      {state.status === "running" && <p>Keep the device plugged in and the app open.</p>}
      {state.progress && (
        <>
          <progress className="device-bar" max={100} value={percent(state.progress.overall)} aria-label="Install progress" />
          <p className="device-note">{progressText(state)}</p>
        </>
      )}
      <div aria-live="polite">
        {state.status === "failed" && (
          <div className="device-error" role="alert">
            <p>{state.error}</p>
            {state.problems.length > 0 && <ul>{state.problems.map((p) => <li key={p}>{p}</li>)}</ul>}
          </div>
        )}
        {state.status === "done" && <p><strong>Installed.</strong> {successText(state.restarted)}</p>}
      </div>
    </section>
  );
}
