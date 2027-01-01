import { useCallback, useRef, useState } from "react";
import { cn } from "../../utils/cn";
import { Button } from "./Button";
import { Icon, type IconName } from "./Icon";
import { IconButton } from "./IconButton";
import type { StatusTone } from "./StatusDot";

export type ToastKind = "info" | "success" | "error";
/** The tone of each kind's square light and icon. */
const LOOK: Record<ToastKind, { tone: StatusTone; icon: IconName }> = {
  info: { tone: "accent", icon: "info" }, success: { tone: "success", icon: "check" }, error: { tone: "danger", icon: "warning" },
};
export interface ToastAction { label: string; run: () => void }  // e.g. Undo
export interface ToastItem { id: number; kind: ToastKind; message: string; action?: ToastAction }

export function useToasts(): {
  items: ToastItem[]; push(kind: ToastKind, message: string, action?: ToastAction): void; dismiss(id: number): void;
} {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const dismiss = useCallback((id: number) => setItems((l) => l.filter((t) => t.id !== id)), []);
  const push = useCallback((kind: ToastKind, message: string, action?: ToastAction) => {
    const id = nextId.current++;
    setItems((l) => [...l.slice(-3), { id, kind, message, action }]);
    // A toast with an action (Undo) stays until it is used or dismissed: a timer is too short to reach it by keyboard.
    if (!action) setTimeout(() => dismiss(id), 4000);
  }, [dismiss]);
  return { items, push, dismiss };
}

/** `inline` lays the stack out in normal flow instead of fixed to the window corner (the styleguide). */
export function ToastHost({ items, onDismiss, inline = false }: { items: ToastItem[]; onDismiss(id: number): void; inline?: boolean }) {
  return (
    <div
      className={cn(
        "pointer-events-none flex flex-col gap-3",
        inline ? "items-start p-1" : "fixed right-4 bottom-[calc(var(--spacing-footer)+--spacing(3))] z-40 items-end [-webkit-app-region:no-drag]",
      )}
      aria-live="polite"
    >
      {items.map((t) => (
        <div key={t.id} role={t.kind === "error" ? "alert" : undefined}
          className={cn(
            "pointer-events-auto flex min-h-control-lg max-w-105 min-w-60 items-center gap-3 bg-cream px-4 py-2 text-md font-bold text-bark px-border",
            `tone-${LOOK[t.kind].tone}`,
          )}>
          <span aria-hidden="true" className="size-2 flex-none bg-(--tone)" />
          <span className="flex-none text-(--tone-text)"><Icon name={LOOK[t.kind].icon} size={12} /></span>
          <span className="min-w-0 flex-1 break-words">{t.message}</span>
          {t.action && (
            <span className="inline-flex flex-none items-center gap-2">
              <Button variant="link" onClick={() => { t.action?.run(); onDismiss(t.id); }}>{t.action.label}</Button>
              <IconButton icon="close" label="Dismiss" onClick={() => onDismiss(t.id)} />
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
