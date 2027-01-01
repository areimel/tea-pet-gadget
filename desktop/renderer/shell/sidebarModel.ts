// Pure: what the sidebar lists, in which groups, and what a closed sidebar keeps.
import type { AppDefinition, AppGroup } from "../apps/types";
import type { IconName } from "../components/common/Icon";
import type { Route, RouterAction } from "./router";

export interface SidebarItem {
  id: string;
  label: string;
  icon: IconName;
  current: boolean;
  badge?: string;
  /** Only on a closed sidebar, where the words are not on screen. */
  tooltip?: string;
  action: RouterAction;
}
export interface SidebarSection { id: string; label?: string; items: SidebarItem[] }
export interface SidebarModel { sections: SidebarSection[]; foot: SidebarItem[] }

/** A badge per app id: "2 edited". */
export type Badges = Readonly<Record<string, string>>;

const GROUPS: readonly [AppGroup, string][] = [["customise", "Customise"], ["gadget", "Gadget"], ["developer", "Developer"]];

export const editedBadges = (editedTeas: number): Badges => (editedTeas > 0 ? { teas: `${editedTeas} edited` } : {});

export function sidebarModel(p: {
  home: AppDefinition; apps: readonly AppDefinition[]; route: Route; open: boolean; badges?: Badges;
}): SidebarModel {
  const item = (id: string, label: string, icon: IconName, current: boolean, action: RouterAction): SidebarItem => {
    const badge = p.badges?.[id];
    return {
      id, label, icon, current, action,
      ...(badge ? { badge } : {}),
      ...(p.open ? {} : { tooltip: badge ? `${label}, ${badge}` : label }),
    };
  };
  const appItem = (a: AppDefinition) =>
    item(a.id, a.name, a.icon, p.route.view === "app" && p.route.appId === a.id, { type: "open", appId: a.id });
  const sections: SidebarSection[] = [
    { id: "top", items: [
      item(p.home.id, p.home.name, p.home.icon, p.route.view === "home", { type: "home" }),
      // An app with no group sits with Home, so none can go missing.
      ...p.apps.filter((a) => !a.group).map(appItem),
    ] },
    ...GROUPS.map(([id, label]) => ({ id, label, items: p.apps.filter((a) => a.group === id).map(appItem) })),
  ];
  return {
    sections: sections.filter((s) => s.items.length),
    foot: [
      item("help", "Help", "help", p.route.view === "help", { type: "help" }),
      item("settings", "Settings", "settings", p.route.view === "settings", { type: "settings" }),
    ],
  };
}
