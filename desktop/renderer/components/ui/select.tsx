import type { ComponentProps } from "react";
import { Select as SelectPrimitive } from "radix-ui";
import { cn } from "../../utils/cn";
import { Icon } from "../common/Icon";

/* shadcn's select in the pixel look. Only what Dropdown needs: no Value, no groups, popper placement. */

export const selectTriggerClass =
  "press inline-flex h-control-md items-center gap-2 border-0 bg-sand px-3 font-sans text-md font-bold text-bark [-webkit-app-region:no-drag]";

/** The list's frame. The border is a shadow, so it takes no room. */
export const selectPanelClass = "bg-cream px-border p-1 font-sans text-bark [-webkit-app-region:no-drag]";

export const selectItemClass = cn(
  "flex h-control-sm shrink-0 cursor-pointer select-none items-center whitespace-nowrap px-3 text-md font-bold",
  "hover:bg-tile-hover data-[highlighted]:bg-tile-hover focus-visible:-outline-offset-3",
  "data-[state=checked]:bg-bark data-[state=checked]:text-cream data-[state=checked]:focus-visible:outline-focus-dusk",
);

export const Select = SelectPrimitive.Root;

export function SelectTrigger({ className, ...props }: ComponentProps<typeof SelectPrimitive.Trigger>) {
  return <SelectPrimitive.Trigger data-slot="select-trigger" className={cn(selectTriggerClass, className)} {...props} />;
}

const scrollClass = "flex h-5 shrink-0 items-center justify-center";

export function SelectContent({ className, children, ...props }: ComponentProps<typeof SelectPrimitive.Content>) {
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Content data-slot="select-content" position="popper" sideOffset={6} collisionPadding={8}
        className={cn(selectPanelClass, "z-50 flex max-h-(--radix-select-content-available-height) min-w-[max(var(--radix-select-trigger-width),160px)] flex-col", className)}
        {...props}>
        <SelectPrimitive.ScrollUpButton className={scrollClass}><Icon name="chevronUp" size={12} /></SelectPrimitive.ScrollUpButton>
        <SelectPrimitive.Viewport>{children}</SelectPrimitive.Viewport>
        <SelectPrimitive.ScrollDownButton className={scrollClass}><Icon name="chevronDown" size={12} /></SelectPrimitive.ScrollDownButton>
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  );
}

export function SelectItem({ className, children, ...props }: ComponentProps<typeof SelectPrimitive.Item>) {
  return (
    <SelectPrimitive.Item data-slot="select-item" className={cn(selectItemClass, className)} {...props}>
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
    </SelectPrimitive.Item>
  );
}
