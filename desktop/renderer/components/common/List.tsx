import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "../../utils/cn";

export function List({ label, className, ...rest }: HTMLAttributes<HTMLUListElement> & { label: string }) {
  return <ul {...rest} className={cn("m-0 list-none bg-cream p-0 text-bark", className)} aria-label={label} />;
}

const line = "block max-w-full min-w-0 truncate";

/**
 * One row. With `onSelect` the title is the button that selects it; without it the title is plain text
 * (use that when the row's own control, such as a checkbox, does the work). `secondary` is a quieter second
 * line under the title; `wrap` lets the title run to several lines instead of cutting it with an ellipsis.
 * `optionId` makes the row an option of a listbox (give the `List` `role="listbox"`): the row itself is clicked,
 * `selected` becomes `aria-selected`, and focus stays wherever the owner keeps it (a combobox input).
 */
export function ListRow(p: {
  selected?: boolean; onSelect?(): void; leading?: ReactNode; title: ReactNode; secondary?: ReactNode;
  wrap?: boolean; meta?: ReactNode; trailing?: ReactNode; optionId?: string;
}) {
  const body = (
    <>
      <span className={cn(line, p.wrap && "overflow-visible whitespace-normal wrap-anywhere")}>{p.title}</span>
      {p.secondary && <span className={cn(line, "list-row-secondary text-sm font-semibold text-muted")}>{p.secondary}</span>}
    </>
  );
  // `list-row-title` and `list-row-secondary` are names the tests and the Teas styles select.
  const cls = "list-row-title flex min-w-0 flex-1 flex-col items-start justify-center self-stretch py-1 text-left font-bold";
  const option = p.optionId
    ? { id: p.optionId, role: "option", "aria-selected": !!p.selected, onClick: p.onSelect }
    : {};
  return (
    <li
      className={cn(
        "flex min-h-[42px] items-center gap-2.5 border-b-2 border-sand px-3",
        p.selected ? "bg-amber-selected inset-ring-3 inset-ring-bark" : "hover:bg-tile-hover",
        p.optionId && "cursor-pointer",
      )}
      {...option}
    >
      {p.leading && <span className="flex flex-none items-center text-muted">{p.leading}</span>}
      {p.onSelect && !p.optionId
        ? <button type="button" className={cn(cls, "focus-visible:-outline-offset-3")} aria-current={p.selected || undefined} onClick={p.onSelect}>{body}</button>
        : <div className={cls}>{body}</div>}
      {p.meta && <span className="flex-none text-sm font-semibold text-muted">{p.meta}</span>}
      {p.trailing && <span className="flex flex-none items-center gap-1">{p.trailing}</span>}
    </li>
  );
}
