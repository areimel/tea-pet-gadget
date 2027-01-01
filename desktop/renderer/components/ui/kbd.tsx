import type { ComponentProps } from "react";
import { cn } from "../../utils/cn";

/* Hand-copied from shadcn/ui, restyled. On dark chrome (an ancestor with `dusk`) it is dusk with cream words. */
export function Kbd({ className, ...props }: ComponentProps<"kbd">) {
  return (
    <kbd
      data-slot="kbd"
      className={cn("inline-block min-w-5 bg-sand px-1.5 py-0.5 text-center font-sans text-xs leading-[1.4] font-bold text-bark [.dusk_&]:bg-dusk [.dusk_&]:text-cream", className)}
      {...props}
    />
  );
}
