/** The Home parts of "Build and install": progress, what came of it, and its buttons. */
import { Button } from "../components/common/Button";
import { Hint } from "../components/common/Hint";
import { Notice } from "../components/common/Notice";
import { ProgressBar } from "../components/common/ProgressBar";
import { buildAndInstall } from "../apps/device/buildAndInstall";
import type { BuildAndInstallView, FlowButton } from "../apps/device/buildAndInstallModel";
import { ProblemList } from "../apps/build/ProblemList";
import { useShell } from "../shell/ShellContext";
import { cn } from "../utils/cn";

const STEP_WORDS = { done: "Done", current: "Working", failed: "Stopped", pending: "Waiting" } as const;

export function InstallProgress({ view, installing }: { view: BuildAndInstallView; installing: boolean }) {
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex justify-between gap-3 font-bold">
        <span role="status">{view.headline}</span>
        {view.percent !== null && <span>{Math.round(view.percent)}%</span>}
      </div>
      <ProgressBar label={installing ? "Install progress" : "Build progress"} value={view.percent} />
      {installing && <Hint>Keep the USB cable plugged in.</Hint>}
      {!installing && view.notes.map((n) => <Hint key={n}>{n}</Hint>)}
      {view.detail && <Hint>{view.detail}</Hint>}
      {view.steps.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm font-bold">All steps</summary>
          <ol className="m-0 mt-1 list-none p-0">
            {view.steps.map((s) => (
              <li key={s.id} aria-current={s.status === "current" ? "step" : undefined}
                className={cn("flex justify-between gap-3 border-b-2 border-sand py-1 text-sm font-semibold",
                  s.status === "current" && "font-extrabold", s.status === "failed" && "text-danger")}>
                <span>{s.label}</span>
                <span>{STEP_WORDS[s.status]}</span>
              </li>
            ))}
          </ol>
        </details>
      )}
    </div>
  );
}

/** What is left to read once a run has stopped. */
export function InstallOutcome({ view }: { view: BuildAndInstallView }) {
  const { navigate } = useShell();
  return (
    <div className="flex flex-col gap-3" aria-live="polite">
      {view.success
        ? <Notice tone="success" title={view.headline}>{view.success}</Notice>
        : <p className="font-extrabold">{view.headline}</p>}
      {(view.error || view.installProblems.length > 0) && (
        <Notice tone="danger" role="alert">
          {view.error && <p>{view.error}</p>}
          {view.installProblems.length > 0 && <ul className="list-disc pl-5">{view.installProblems.map((p) => <li key={p}>{p}</li>)}</ul>}
        </Notice>
      )}
      <ProblemList groups={view.problems}
        onOpen={(appId, recordId) => navigate({ type: "open", appId, recordId: recordId ?? undefined })} />
    </div>
  );
}

export function InstallButtons({ buttons, startDisabled, onStart }: {
  buttons: FlowButton[]; startDisabled: boolean; onStart(): void;
}) {
  const { navigate } = useShell();
  return buttons.map((b) => {
    if (b.id === "setUp") {
      return <Button key={b.id} variant="link" onClick={() => navigate({ type: "open", appId: "build" })}>{b.label}</Button>;
    }
    if (b.id === "cancel") {
      return <Button key={b.id} variant="quiet" size="md" disabled={b.disabled} onClick={buildAndInstall.cancel}>{b.label}</Button>;
    }
    // Called from the click itself: the browser only gives a serial port then.
    return (
      <Button key={b.id} size="lg" disabled={b.disabled || (b.id === "start" && startDisabled)}
        onClick={b.id === "start" ? onStart : buildAndInstall.installNow}>
        {b.label}
      </Button>
    );
  });
}
