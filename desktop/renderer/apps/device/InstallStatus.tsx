import { successText, type InstallState } from "../../../shared/flash/flashModel";
import { Icon, type IconName } from "../../components/common/Icon";
import { Notice } from "../../components/common/Notice";
import { ProgressBar } from "../../components/common/ProgressBar";
import { SectionCard } from "../../components/common/SectionCard";
import { StatusDot, type StatusTone } from "../../components/common/StatusDot";
import { cn } from "../../utils/cn";
import { percent, progressText, stepViews, type StepStatus } from "./deviceView";

const LOOK: Record<StepStatus, { tone: StatusTone; word: string; icon: IconName | null; row?: string }> = {
  done: { tone: "success", word: "Done", icon: "check" },
  current: { tone: "accent", word: "Working", icon: "chevronRight", row: "bg-sand font-extrabold" },
  failed: { tone: "danger", word: "Stopped", icon: "close", row: "font-extrabold text-danger" },
  waiting: { tone: "muted", word: "Waiting", icon: null, row: "text-muted" },
};

/** Where the install is, what went wrong, and what to expect when it worked. */
export function InstallStatus({ state }: { state: InstallState }) {
  return (
    <SectionCard title="Progress">
      <div className="flex flex-col gap-3">
        <ol className="m-0 list-none p-0">
          {stepViews(state).map((s) => {
            const look = LOOK[s.status];
            return (
              <li key={s.id} aria-current={s.status === "current" ? "step" : undefined}
                className={cn("flex min-h-control-sm items-center gap-3 border-b-2 border-sand px-2 font-semibold", look.row)}>
                <span className="grid w-3 flex-none place-items-center">{look.icon && <Icon name={look.icon} size={12} />}</span>
                <span className="min-w-0 flex-1">{s.label}</span>
                <StatusDot tone={look.tone}>{look.word}</StatusDot>
              </li>
            );
          })}
        </ol>
        {state.status === "running" && <p className="font-bold">Keep the device plugged in and the app open.</p>}
        {state.progress && (
          <div className="flex flex-col gap-1.5">
            <ProgressBar label="Install progress" value={percent(state.progress.overall)} />
            <p className="text-sm font-semibold text-muted">{progressText(state)}</p>
          </div>
        )}
        <div aria-live="polite">
          {state.status === "failed" && (
            <Notice tone="danger" role="alert">
              <p>{state.error}</p>
              {state.problems.length > 0 && <ul className="list-disc pl-5">{state.problems.map((p) => <li key={p}>{p}</li>)}</ul>}
            </Notice>
          )}
          {state.status === "done" && (
            <Notice tone="success" title="Installed.">
              <p>{successText(state.restarted)}</p>
              {state.note && <p className="font-bold">{state.note}</p>}
            </Notice>
          )}
        </div>
      </div>
    </SectionCard>
  );
}
