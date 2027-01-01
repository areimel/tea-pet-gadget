import type { ComponentProps } from "react";
import { cn } from "../../utils/cn";
import { textBox } from "./input";

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea data-slot="textarea" className={cn(textBox, "min-h-24 resize-y py-3", className)} {...props} />;
}
