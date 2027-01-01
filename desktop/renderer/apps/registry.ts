import type { AppDefinition } from "./types";
import { build } from "./build";
import { device } from "./device";
import { pets } from "./pets";
import { teas } from "./teas";
import { themes } from "./themes";
import { styleguide } from "./styleguide";

/** The sections every build has. Array order is the sidebar order and the Ctrl/Cmd+1..9 number. Home is not one. */
export const BASE_APPS: readonly AppDefinition[] = [teas, pets, themes, build, device];

/** Dev-only apps. They go last so Ctrl/Cmd+1..9 never move, and they are absent from release builds. */
export const DEV_APPS: readonly AppDefinition[] = [styleguide];

export const APPS: readonly AppDefinition[] = __STYLEGUIDE__ ? [...BASE_APPS, ...DEV_APPS] : BASE_APPS;
