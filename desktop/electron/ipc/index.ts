import { register as app } from "./app";
import { register as data } from "./data";
import { register as settings } from "./settings";
import { register as clipboard } from "./clipboard";
import { register as widgets } from "./widgets";
import { register as update } from "./update";

export function registerIpc(): void {
  for (const register of [app, data, settings, clipboard, widgets, update]) register();
}
