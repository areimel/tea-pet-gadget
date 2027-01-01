import type { ComponentProps } from "react";
import { cn } from "../../utils/cn";

/** The look shared by single-line and multi-line text boxes. */
export const textBox = "w-full min-w-0 bg-paper px-3 text-md text-bark shadow-[inset_0_0_0_2px_var(--color-sand)] "
  + "placeholder:text-muted disabled:opacity-55 aria-invalid:shadow-[inset_0_0_0_2px_var(--color-danger)] "
  + "aria-invalid:focus-visible:outline-danger";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input data-slot="input" className={cn(textBox, "h-control-md", className)} {...props} />;
}
