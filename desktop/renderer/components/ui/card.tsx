/** shadcn/ui card, in the pixel look: a cream box with a hard border and a green step under it. */
import { Slot } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "../../utils/cn";

export function Card({ asChild, className, ...props }: ComponentProps<"div"> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "div";
  return <Comp data-slot="card" className={cn("flex min-w-0 flex-col gap-3 bg-cream p-4 text-bark px-card", className)} {...props} />;
}

export function CardHeader({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="card-header" className={cn("flex items-center justify-between gap-3", className)} {...props} />;
}

export function CardTitle({ asChild, className, ...props }: ComponentProps<"h2"> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "h2";
  return <Comp data-slot="card-title" className={cn("m-0 min-w-0 font-display text-3xl", className)} {...props} />;
}

export function CardContent({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="card-content" className={cn("min-w-0 flex-1", className)} {...props} />;
}

export function CardFooter({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="card-footer" className={cn("flex flex-wrap items-center gap-3.5 p-[3px] pt-1", className)} {...props} />;
}
