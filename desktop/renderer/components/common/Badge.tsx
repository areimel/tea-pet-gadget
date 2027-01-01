import { cn } from "../../utils/cn";
import { Badge as UiBadge } from "../ui/badge";

export type BadgeVariant = "outline" | "solid" | "quiet" | "tag";

interface Props {
  children: string;
  variant?: BadgeVariant;
  /** Makes the badge a toggle button. Pair with `pressed` and, for "must not have", `excluded`. */
  onClick?(): void;
  pressed?: boolean;
  /** A third toggle state (strike-through, danger words). Reported as `aria-pressed="mixed"`. */
  excluded?: boolean;
  /** Adds a close button labelled "Remove <text>". */
  onRemove?(): void;
  count?: number;
  title?: string;
  className?: string;
}

const PART = "inline-flex min-w-0 items-center gap-1.5 border-0 bg-transparent p-0 text-inherit [font:inherit]";

/** A small sand chip: plain, a toggle filter, a removable tag, or both of the last two. `outline` and `tag` look alike. */
export function Badge({ children, variant = "outline", onClick, pressed, excluded, onRemove, count, title, className }: Props) {
  const inner = (
    <>
      <span className={cn("truncate", excluded && "line-through")}>{children}</span>
      {count !== undefined && <span className="font-semibold">{count}</span>}
    </>
  );
  return (
    <UiBadge
      title={title} variant={variant === "solid" || variant === "quiet" ? variant : "default"}
      className={cn(
        (onClick || onRemove) && "has-[button:hover]:brightness-95",
        pressed && variant !== "solid" && "bg-amber-selected shadow-[inset_0_0_0_2px_var(--color-bark)]",
        excluded && "text-danger",
        className,
      )}
    >
      {onClick ? (
        <button type="button" className={PART} aria-pressed={excluded ? "mixed" : !!pressed} onClick={onClick}>{inner}</button>
      ) : inner}
      {onRemove && (
        <button type="button" className={cn(PART, "-mr-1 p-0.5")} aria-label={`Remove ${children}`} onClick={onRemove}>
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="square" aria-hidden="true">
            <path d="M5 5l14 14 M19 5L5 19" />
          </svg>
        </button>
      )}
    </UiBadge>
  );
}
