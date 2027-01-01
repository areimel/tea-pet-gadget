import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "../../utils/cn";

/* Hand-copied from shadcn/ui, restyled. On dark chrome (an ancestor with `dusk`) it is dusk with amber words. */
export const badgeVariants = cva(
  "inline-flex max-w-full items-center gap-1.5 px-2.5 py-[3px] text-sm leading-[1.4] font-bold",
  {
    variants: {
      variant: {
        default: "bg-secondary text-secondary-foreground [.dusk_&]:bg-dusk-hover [.dusk_&]:text-focus-dusk",
        solid: "bg-primary text-primary-foreground",
        quiet: "bg-transparent text-muted-strong [.dusk_&]:text-dusk-text",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export function Badge({ className, variant, ...props }: ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />;
}
