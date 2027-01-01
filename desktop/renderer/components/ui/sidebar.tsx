import { createContext, useContext, type ComponentProps } from "react";
import { Slot } from "radix-ui";
import { cn } from "../../utils/cn";

/*
 * Hand-copied from shadcn/ui, cut down and restyled. Open or closed is the caller's state: there is no cookie and
 * no key listener here (the shortcut is the shell.sidebar command). Closed, it shows icons only; labels and badges
 * stay in the page for assistive tech.
 */
const SidebarOpen = createContext(true);

export function Sidebar({ open, className, ...props }: ComponentProps<"aside"> & { open: boolean }) {
  return (
    <SidebarOpen.Provider value={open}>
      <aside
        data-slot="sidebar" data-state={open ? "open" : "closed"}
        className={cn("dusk flex min-h-0 shrink-0 flex-col gap-5 overflow-x-hidden overflow-y-auto bg-dusk-side px-3 py-4 text-cream",
          "[@media(max-height:600px)]:gap-2 [@media(max-height:600px)]:py-2",
          open ? "w-sidebar" : "w-sidebar-closed", className)}
        {...props}
      />
    </SidebarOpen.Provider>
  );
}

export function SidebarContent({ className, ...props }: ComponentProps<"nav">) {
  return <nav data-slot="sidebar-content" className={cn("flex flex-auto flex-col gap-5 [@media(max-height:600px)]:gap-2", className)} {...props} />;
}

export function SidebarGroup({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="sidebar-group" className={cn("flex flex-col gap-1", className)} {...props} />;
}

export function SidebarGroupLabel({ className, ...props }: ComponentProps<"div">) {
  const open = useContext(SidebarOpen);
  return (
    <div data-slot="sidebar-group-label"
      className={cn("px-2 pb-1 font-display text-lg leading-none text-dusk-text", !open && "visually-hidden", className)} {...props} />
  );
}

export function SidebarMenu({ className, ...props }: ComponentProps<"ul">) {
  return <ul data-slot="sidebar-menu" className={cn("m-0 flex list-none flex-col gap-1 p-0", className)} {...props} />;
}

export function SidebarMenuItem(props: ComponentProps<"li">) {
  return <li data-slot="sidebar-menu-item" {...props} />;
}

export function SidebarMenuButton({ asChild, isActive, className, ...props }: ComponentProps<"button"> & { asChild?: boolean; isActive?: boolean }) {
  const Part = asChild ? Slot.Root : "button";
  return (
    <Part
      data-slot="sidebar-menu-button" data-active={isActive || undefined}
      className={cn("flex h-control-lg w-full items-center gap-3.5 px-2 text-left font-bold whitespace-nowrap no-underline",
        "[@media(max-height:600px)]:h-control-sm [@media(max-height:600px)]:shrink-0",
        isActive ? "bg-amber font-extrabold text-ink shadow-[inset_0_-4px_0_var(--color-amber-edge)] focus-visible:outline-ink!" : "hover:bg-dusk-hover",
        className)}
      {...props}
    />
  );
}

export function SidebarMenuLabel({ className, ...props }: ComponentProps<"span">) {
  const open = useContext(SidebarOpen);
  return <span data-slot="sidebar-menu-label" className={cn("min-w-0 flex-1 truncate", !open && "visually-hidden", className)} {...props} />;
}

export function SidebarMenuBadge({ className, ...props }: ComponentProps<"span">) {
  const open = useContext(SidebarOpen);
  return (
    <span data-slot="sidebar-menu-badge"
      className={cn("bg-dusk-hover px-2 py-0.5 text-xs font-bold text-focus-dusk", !open && "visually-hidden", className)} {...props} />
  );
}

export function SidebarFooter({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="sidebar-footer" className={cn("flex flex-col gap-1", className)} {...props} />;
}
