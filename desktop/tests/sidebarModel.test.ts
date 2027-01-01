import { describe, expect, it } from "vitest";
import type { AppDefinition, AppGroup } from "../renderer/apps/types";
import type { Route } from "../renderer/shell/router";
import { editedBadges, sidebarModel } from "../renderer/shell/sidebarModel";

const app = (id: string, group?: AppGroup): AppDefinition =>
  ({ id, name: id[0].toUpperCase() + id.slice(1), icon: "info", group, summary: "", component: null as never });
const home = app("home");
const apps = [app("teas", "customise"), app("build", "gadget"), app("pets", "customise")];
const model = (route: Route = { view: "home" }, open = true, badges = {}) => sidebarModel({ home, apps, route, open, badges });
const all = (m: ReturnType<typeof model>) => [...m.sections.flatMap((s) => s.items), ...m.foot];

describe("sidebarModel", () => {
  it("lists Home, then each group in registry order, with Help and Settings at the foot", () => {
    const m = model();
    expect(m.sections.map((s) => [s.label, s.items.map((i) => i.id)])).toEqual([
      [undefined, ["home"]], ["Customise", ["teas", "pets"]], ["Gadget", ["build"]],
    ]);
    expect(m.foot.map((i) => i.id)).toEqual(["help", "settings"]);
  });
  it("adds the Developer group only when there is something in it, and keeps an app with no group", () => {
    const m = sidebarModel({ home, apps: [app("styleguide", "developer"), app("loose")], route: { view: "home" }, open: true });
    expect(m.sections.map((s) => [s.label, s.items.map((i) => i.id)])).toEqual([
      [undefined, ["home", "loose"]], ["Developer", ["styleguide"]],
    ]);
  });
  it("marks exactly the open screen", () => {
    const current = (route: Route) => all(model(route)).filter((i) => i.current).map((i) => i.id);
    expect(current({ view: "home" })).toEqual(["home"]);
    expect(current({ view: "help" })).toEqual(["help"]);
    expect(current({ view: "settings" })).toEqual(["settings"]);
    expect(current({ view: "app", appId: "pets", recordId: null })).toEqual(["pets"]);
  });
  it("opens the screen an item stands for", () => {
    expect(all(model()).map((i) => i.action)).toEqual([
      { type: "home" }, { type: "open", appId: "teas" }, { type: "open", appId: "pets" }, { type: "open", appId: "build" },
      { type: "help" }, { type: "settings" },
    ]);
  });
  it("shows a badge by app id", () => {
    const teas = all(model(undefined, true, editedBadges(2))).find((i) => i.id === "teas");
    expect(teas?.badge).toBe("2 edited");
    expect(teas?.tooltip).toBeUndefined();
    expect(editedBadges(0)).toEqual({});
  });
  it("puts the words and the badge in the tooltip when closed", () => {
    const items = all(model(undefined, false, editedBadges(1)));
    expect(items.find((i) => i.id === "teas")?.tooltip).toBe("Teas, 1 edited");
    expect(items.find((i) => i.id === "help")?.tooltip).toBe("Help");
    expect(items.every((i) => i.tooltip)).toBe(true);
  });
});
