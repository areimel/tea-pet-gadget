import { register as app } from "./app";
import { register as data } from "./data";
import { register as settings } from "./settings";
import { register as update } from "./update";
import { register as flash } from "./flash";
import { register as toolchain } from "./toolchain";
import { register as content } from "./content";
import { register as build } from "./build";

export function registerIpc(): void {
  for (const register of [app, data, settings, update, flash, toolchain, content, build]) register();
}
