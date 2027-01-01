import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useDismiss } from "../../hooks/useDismiss";
import { cn } from "../../utils/cn";
import { DialogContent, DialogPortal, DialogRoot, DialogScrim, DialogTitle, dialogPanel } from "../ui/dialog";
import { Button } from "./Button";
import { IconButton } from "./IconButton";

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

const focusables = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null);

const WIDTH = { sm: "w-[360px]", md: "w-[480px]", lg: "w-[680px]" };

interface Props {
  title: string;
  onClose(): void;
  children: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
  /** Show the dialog in normal flow (the styleguide): no backdrop, no aria-modal, no focus move or trap, never dismisses itself. */
  inline?: boolean;
}

/**
 * Modal dialog. On open, focus goes to `[data-autofocus]`, else the first control in the body or footer,
 * else the close button. Tab stays inside, Escape and the backdrop close it, focus goes back on close.
 * Escape is useDismiss's alone; Radix's own Escape and outside-click closing are switched off.
 */
export function Dialog({ title, onClose, children, footer, size = "md", inline = false }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const inlineTitleId = useId();
  // Read while rendering: an `autoFocus` inside the dialog moves focus before any effect runs.
  const [returnTo] = useState(() => (document.activeElement instanceof HTMLElement ? document.activeElement : null));
  useDismiss(ref, () => onClose(), { outside: false, enabled: !inline });

  useEffect(() => {
    if (inline) return;
    return () => { if (returnTo?.isConnected) returnTo.focus(); };
  }, [inline, returnTo]);

  const focusFirst = (e: Event) => {
    e.preventDefault();
    const root = ref.current;
    if (!root) return;
    const inContent = [...root.querySelectorAll<HTMLElement>(".dialog-body, .dialog-foot")].flatMap(focusables);
    const target = root.querySelector<HTMLElement>("[data-autofocus]") ?? inContent[0] ?? focusables(root)[0] ?? root;
    target.focus();
  };

  const heading = "min-w-0 break-words";
  const parts = (
    <>
      <div className="flex items-center justify-between gap-3 border-b-[3px] border-sand py-3 pr-3 pl-6">
        {inline
          ? <h2 id={inlineTitleId} className={heading}>{title}</h2>
          : <DialogTitle className={heading}>{title}</DialogTitle>}
        <IconButton icon="close" label="Close" onClick={onClose} />
      </div>
      <div className="dialog-body min-h-0 overflow-auto p-6 [&>*+*]:mt-3">{children}</div>
      {footer && (
        <div className="dialog-foot flex flex-wrap justify-end gap-3 border-t-[3px] border-sand px-6 py-4 [&>.dialog-foot-start]:mr-auto">{footer}</div>
      )}
    </>
  );

  if (inline) {
    return (
      <div className="p-1 pb-3">
        <div className={cn(dialogPanel, WIDTH[size])} role="dialog" aria-labelledby={inlineTitleId}>{parts}</div>
      </div>
    );
  }

  return (
    <DialogRoot open modal={false}>
      <DialogPortal>
        {/* preventDefault: or the press moves focus to the body after it has gone back to the opener. */}
        <DialogScrim onPointerDown={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); onClose(); } }}>
          <DialogContent
            ref={ref} className={WIDTH[size]} tabIndex={-1} aria-modal aria-describedby={undefined}
            onOpenAutoFocus={focusFirst}
            onCloseAutoFocus={(e) => e.preventDefault()}
            onEscapeKeyDown={(e) => e.preventDefault()}
            onInteractOutside={(e) => e.preventDefault()}
          >
            {parts}
          </DialogContent>
        </DialogScrim>
      </DialogPortal>
    </DialogRoot>
  );
}

/** A yes/no question. Cancel comes first in the footer and so takes the initial focus. */
export function ConfirmDialog(p: {
  title: string; body?: string; confirmLabel: string; cancelLabel?: string; danger?: boolean;
  onConfirm(): void; onCancel(): void; inline?: boolean;
}) {
  return (
    <Dialog title={p.title} size="sm" onClose={p.onCancel} inline={p.inline}
      footer={<>
        <Button variant="quiet" onClick={p.onCancel}>{p.cancelLabel ?? "Cancel"}</Button>
        <Button variant={p.danger ? "danger" : "primary"} onClick={p.onConfirm}>{p.confirmLabel}</Button>
      </>}>
      {p.body && <p className="text-muted">{p.body}</p>}
    </Dialog>
  );
}
