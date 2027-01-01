import { cn } from "../../utils/cn";

export type StatusTone = "accent" | "success" | "muted" | "danger";

interface Props {
  tone?: StatusTone;
  children: string;
  className?: string;
  /** Show only the light; the label stays for assistive technology. */
  hideLabel?: boolean;
}

/** The square 8px status light with its label. */
export function StatusDot({ tone = "accent", children, className, hideLabel }: Props) {
  return (
    <span
      className={cn(
        "status inline-flex items-center gap-2 text-xs leading-normal font-bold whitespace-nowrap before:size-2 before:flex-none before:bg-(--tone) before:content-['']",
        `tone-${tone}`, tone === "muted" && "text-(--tone-text) [.dusk_&]:text-dusk-text", className,
      )}
    >
      {hideLabel ? <span className="visually-hidden">{children}</span> : children}
    </span>
  );
}
