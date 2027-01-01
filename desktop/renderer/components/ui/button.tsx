import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "../../utils/cn";

/* Hand-copied from shadcn/ui, restyled. On dark chrome (an ancestor with `dusk`) ghost hovers dusk. */
export const buttonVariants = cva(
  "press inline-flex shrink-0 items-center justify-center gap-2 border-0 font-sans text-md leading-none font-bold whitespace-nowrap",
  {
    variants: {
      variant: {
        primary: "px-button bg-primary text-primary-foreground",
        secondary: "bg-secondary text-secondary-foreground aria-pressed:bg-amber-selected",
        dark: "bg-bark text-cream",
        ghost: "bg-transparent enabled:hover:bg-tile-hover aria-pressed:bg-amber-selected aria-pressed:text-ink [.dusk_&]:enabled:hover:bg-dusk-hover",
        danger: "px-border bg-destructive text-destructive-foreground",
        link: "bg-transparent font-semibold underline decoration-2 underline-offset-4",
      },
      size: {
        sm: "h-control-sm px-3",
        md: "h-control-md px-3.5",
        lg: "h-control-lg px-5",
        icon: "size-control-sm p-0",
        "icon-lg": "size-control-lg p-0",
        inline: "h-auto p-0",
      },
    },
    compoundVariants: [
      // The inset foot takes 5px at the bottom, so the words sit a little higher.
      { variant: "primary", size: ["sm", "md"], class: "pb-1" },
      { variant: "primary", size: "lg", class: "pb-1 font-display text-2xl font-normal" },
    ],
    defaultVariants: { variant: "primary", size: "sm" },
  },
);

export function Button({ className, variant, size, type = "button", ...props }: ComponentProps<"button"> & VariantProps<typeof buttonVariants>) {
  return <button data-slot="button" type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
