import { Switch as SwitchPrimitive } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "../../utils/cn";

/** Square track and thumb; the track fills with bark when on. */
export function Switch({ className, ...props }: ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root data-slot="switch" {...props}
      className={cn("press inline-flex h-6 w-11 shrink-0 items-center bg-sand px-1 shadow-[inset_0_0_0_2px_var(--color-bark)] "
        + "data-[state=checked]:bg-bark", className)}>
      <SwitchPrimitive.Thumb data-slot="switch-thumb"
        className="block size-4 bg-bark data-[state=checked]:translate-x-5 data-[state=checked]:bg-cream" />
    </SwitchPrimitive.Root>
  );
}
