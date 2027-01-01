import type { HTMLAttributes } from "react";
import { cn } from "../../utils/cn";

export interface HintProps extends HTMLAttributes<HTMLParagraphElement> {
  /** Where it sits: "onCard" (cream or paper, the default) or "onGround" (the meadow, a darker muted). */
  tone?: "onCard" | "onGround";
}

/** A small muted line of help. Takes `id` so a control can point at it with `aria-describedby`. */
export function Hint({ tone = "onCard", className, ...rest }: HintProps) {
  return <p className={cn("text-sm font-semibold", tone === "onCard" ? "text-muted" : "text-muted-strong", className)} {...rest} />;
}
