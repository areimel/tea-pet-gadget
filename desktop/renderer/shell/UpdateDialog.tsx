import { Button } from "../components/common/Button";
import { Dialog } from "../components/common/Dialog";
import { FieldError } from "../components/common/Field";
import { Spinner } from "../components/common/Spinner";
import type { UpdateApi } from "../hooks/useUpdate";
import { dialogModel, type UpdateAction, type UpdateActionId } from "./updateViewModel";

/** What is new, then the steps for this build's update method. Opened from the header chip, About and the palette. */
export function UpdateDialog({ update, onClose }: { update: UpdateApi; onClose(): void }) {
  const s = update.state;
  if (!s) return null;
  const m = dialogModel(s);

  const run: Record<UpdateActionId, () => void> = {
    download: update.download, cancel: update.cancel, install: update.install, restart: update.restart,
    openPage: () => { window.app.invoke("links:open", "releases").catch((e: unknown) => console.warn("links:open failed:", e)); },
    skip: () => { update.skip(); onClose(); },
    later: onClose,
  };
  // Initial focus (Dialog's [data-autofocus]): the primary action, else the first quiet action.
  const focusId = m.primary?.id ?? (m.secondary[0] ?? m.footer[m.footer.length - 1])?.id ?? null;
  const btn = (a: UpdateAction, variant: "primary" | "quiet" | "link", extra?: { className?: string }) =>
    <Button key={a.id} variant={variant} className={extra?.className} onClick={run[a.id]} data-autofocus={a.id === focusId ? "" : undefined}>{a.label}</Button>;
  const [start, ...rest] = m.footer;

  return (
    <Dialog title={m.heading} size="md" onClose={onClose}
      footer={<>
        {start && btn(start, "link", { className: "dialog-foot-start" })}
        {rest.map((a) => btn(a, "quiet"))}
        {m.secondary.map((a) => btn(a, "quiet"))}
        {m.primary && btn(m.primary, "primary")}
      </>}>
      <p className="font-semibold text-muted">{m.current}</p>
      {m.showNotes && (
        <div className="max-h-56 overflow-auto bg-paper p-3 leading-normal break-words whitespace-pre-wrap px-border" tabIndex={0} role="region" aria-label="Release notes">{s.release?.notes}</div>
      )}
      {m.lines.map((l) => <p key={l} className="font-semibold text-muted">{l}</p>)}
      {m.progress && (
        <div className="grid gap-2">
          <div className="h-2.5 overflow-hidden bg-sand px-border" role="progressbar" aria-label="Download progress" aria-valuemin={0} aria-valuemax={100}
            aria-valuenow={m.progress.percent ?? undefined}>
            <span className="block h-full bg-bar-on" style={{ width: `${m.progress.percent ?? 0}%` }} />
          </div>
          <p className="font-semibold text-muted">{m.progress.percent === null ? m.progress.text || "Starting the download" : `${m.progress.percent}%, ${m.progress.text}`}</p>
        </div>
      )}
      {m.indeterminate && <Spinner label={m.lines[0] ?? "Working"} />}
      {m.error && <FieldError id="update-error">{m.error}</FieldError>}
    </Dialog>
  );
}
