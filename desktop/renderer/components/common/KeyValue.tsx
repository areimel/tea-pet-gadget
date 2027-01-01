import type { ReactNode } from "react";
import { cn } from "../../utils/cn";

/** A `<dl>` of trait rows. */
export function KeyValueList({ children, className }: { children: ReactNode; className?: string }) {
  return <dl className={cn("m-0 block p-0", className)}>{children}</dl>;
}

/** One row: the key in small bold, the value truncated with an ellipsis. `title` defaults to the value when it is text. */
export function KeyValue({ label, children, title }: { label: string; children: ReactNode; title?: string }) {
  const tip = title ?? (typeof children === "string" ? children : undefined);
  return (
    <div className="flex items-baseline justify-between gap-4 border-t-2 border-sand py-2">
      <dt className="flex-none text-sm font-bold text-muted">{label}</dt>
      <dd className="m-0 min-w-0 truncate text-right text-md font-extrabold" title={tip}>{children}</dd>
    </div>
  );
}
