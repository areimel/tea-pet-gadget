import type { ReactNode } from "react";

export interface PageHeaderProps {
  /** The screen's `h1`. One PageHeader per screen. */
  title: string;
  /** One line under the title. */
  description?: string;
  /** What state the screen is in (a Badge, a StatusDot, a few words), left of the actions. */
  status?: ReactNode;
  /** The screen's buttons, at the right. */
  actions?: ReactNode;
}

/** The top of a screen, on the meadow ground. It adds no margin of its own. Wraps when narrow. */
export function PageHeader({ title, description, status, actions }: PageHeaderProps) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-5 gap-y-3">
      <div className="flex min-w-0 flex-col gap-1.5">
        <h1 className="text-4xl wrap-anywhere">{title}</h1>
        {description && <p className="font-semibold text-muted-strong">{description}</p>}
      </div>
      {(status || actions) && (
        <div className="ml-auto flex flex-wrap items-center justify-end gap-4">
          {status && <div className="text-sm font-bold text-muted-strong">{status}</div>}
          {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
        </div>
      )}
    </header>
  );
}
