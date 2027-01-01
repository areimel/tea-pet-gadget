import type { ComponentProps } from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { cn } from "../../utils/cn";

/**
 * shadcn's dialog, used non-modal: Radix's modal mode turns off pointer events on the whole body, and the
 * frameless window's header controls must keep working while a dialog is open. So Radix draws no overlay;
 * DialogScrim is a plain cover that starts below the header.
 */
export const DialogRoot = DialogPrimitive.Root;
export const DialogPortal = DialogPrimitive.Portal;

export function DialogScrim({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-scrim"
      className={cn("fixed inset-x-0 top-header bottom-0 z-30 flex items-center justify-center bg-bark/60 p-6 [-webkit-app-region:no-drag]", className)}
      {...props}
    />
  );
}

export const dialogPanel = "flex max-h-full min-h-0 max-w-full flex-col bg-cream text-bark px-card";

export function DialogContent({ className, ...props }: ComponentProps<typeof DialogPrimitive.Content>) {
  return <DialogPrimitive.Content data-slot="dialog-content" className={cn(dialogPanel, "focus:outline-none", className)} {...props} />;
}

export function DialogTitle({ className, ...props }: ComponentProps<typeof DialogPrimitive.Title>) {
  return <DialogPrimitive.Title data-slot="dialog-title" className={cn("font-display text-3xl", className)} {...props} />;
}
