import { Icon } from "../components/common/Icon";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupLabel, SidebarMenu, SidebarMenuBadge,
  SidebarMenuButton, SidebarMenuItem, SidebarMenuLabel,
} from "../components/ui/sidebar";
import type { RouterAction } from "./router";
import type { SidebarItem, SidebarModel } from "./sidebarModel";

function Items({ items, navigate }: { items: readonly SidebarItem[]; navigate(action: RouterAction): void }) {
  return (
    <SidebarMenu>
      {items.map((i) => (
        <SidebarMenuItem key={i.id}>
          <SidebarMenuButton asChild isActive={i.current}>
            <a href={`#${i.id}`} draggable={false} title={i.tooltip} aria-current={i.current ? "page" : undefined}
              onClick={(e) => { e.preventDefault(); navigate(i.action); }}>
              <Icon name={i.icon} />
              <SidebarMenuLabel>{i.label}</SidebarMenuLabel>
              {i.badge && <SidebarMenuBadge>{i.badge}</SidebarMenuBadge>}
            </a>
          </SidebarMenuButton>
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  );
}

export function AppSidebar({ model, open, navigate }: { model: SidebarModel; open: boolean; navigate(action: RouterAction): void }) {
  return (
    <Sidebar open={open} id="sidebar" aria-label="Sidebar">
      <SidebarContent aria-label="Sections">
        {model.sections.map((s) => (
          <SidebarGroup key={s.id}>
            {s.label && <SidebarGroupLabel>{s.label}</SidebarGroupLabel>}
            <Items items={s.items} navigate={navigate} />
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter>
        <Items items={model.foot} navigate={navigate} />
      </SidebarFooter>
    </Sidebar>
  );
}
