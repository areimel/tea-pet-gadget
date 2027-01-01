import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "../../utils/cn";

/** The toggle-group look: a green strip of choices, the chosen one filled. A radio group underneath. */
export function RadioGroup({ className, ...props }: ComponentProps<typeof RadioGroupPrimitive.Root>) {
  return (
    <RadioGroupPrimitive.Root data-slot="radio-group"
      className={cn("m-[3px] inline-flex flex-wrap gap-1 bg-band p-1 px-border", className)} {...props} />
  );
}

export function RadioGroupItem({ className, ...props }: ComponentProps<typeof RadioGroupPrimitive.Item>) {
  return (
    <RadioGroupPrimitive.Item data-slot="radio-group-item" {...props}
      className={cn("press min-h-control-sm px-3 text-md font-bold whitespace-nowrap text-ink focus-visible:outline-offset-0 "
        + "data-[state=checked]:bg-bark data-[state=checked]:text-cream", className)} />
  );
}
