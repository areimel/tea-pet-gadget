import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

/** What a screen shows when there is nothing yet: say what is missing and offer the first action. */
export function EmptyState({ icon, title, body, action }: { icon?: IconName; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="mx-auto grid max-w-[400px] justify-items-center gap-3 px-6 py-12 text-center">
      {icon && <span className="mb-2 grid size-16 place-items-center bg-cream text-bark px-border"><Icon name={icon} size={36} /></span>}
      <h2 className="m-0 font-display text-3xl">{title}</h2>
      {body && <p className="m-0 font-semibold text-muted-strong">{body}</p>}
      {action && <div className="mt-2 flex flex-wrap justify-center gap-3">{action}</div>}
    </div>
  );
}
