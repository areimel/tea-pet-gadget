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

/**
 * The top of a screen, on a plain meadow band so no tuft runs under its words. It adds no margin of its own.
 * Wraps when narrow: then the status goes on a line below, and the buttons stay beside the title.
 */
export function PageHeader({ title, description, status, actions }: PageHeaderProps) {
  return (
    <header className="flex flex-wrap bg-meadow items-end justify-between gap-x-5 gap-y-3">
      <div className="flex min-w-0 flex-col gap-1.5">
        <h1 className="text-4xl wrap-anywhere [@media(max-height:600px)]:text-3xl">{title}</h1>
        {description && <p className="font-semibold text-muted-strong">{description}</p>}
      </div>
      {(status || actions) && (
        <div className="ml-auto flex flex-wrap items-center justify-end gap-4 max-[899px]:contents">
          {status && <div className="text-sm font-bold text-muted-strong max-[899px]:order-last max-[899px]:basis-full max-[899px]:text-right">{status}</div>}
          {actions && <div className="flex flex-wrap items-center gap-3 max-[899px]:ml-auto">{actions}</div>}
        </div>
      )}
    </header>
  );
}
