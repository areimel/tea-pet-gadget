import type { LinkKey } from "@tea-pet/brand";
import type { MenuContext } from "../commands";
import type { MenuAction } from "../menuModel";
import { event, invoke } from "./define";

export interface AppInfo { version: string; platform: string; electron: string; chrome: string; node: string; isPackaged: boolean }
export interface DeepLink { view: "home" | "help" | "settings" | "app"; appId?: string; recordId?: string }
export type DisplayServer = "wayland" | "x11" | "other";
/** launch-options.json: choices main needs before it starts (Linux: run under X11 instead of Wayland). */
export interface LaunchOptions { linuxX11: boolean }
export interface LaunchInfo extends LaunchOptions { displayServer: DisplayServer }
/** canKeepOnTop is false on Wayland, where an app cannot keep itself above other windows. */
export interface CliClientInfo { id: string; label: string; where: string; config: string }
export interface CliCommandExample { name: string; summary: string; example: string }
/** How to reach the `tea-pet` command line on this computer, for Settings > Command line. */
export interface CliInfo {
  /** What to type to run it: `tea-pet`, or the full command line. */
  command: string;
  installedOnPath: boolean;
  guideCommand: string;
  clients: CliClientInfo[];
  firstCommands: CliCommandExample[];
}
export interface WindowFrameState { maximized: boolean; fullscreen: boolean; focused: boolean; canKeepOnTop: boolean }
// tea-pet-studio://home | tea-pet-studio://help | tea-pet-studio://settings | tea-pet-studio://open/<appId>[/<recordId>]
// appId matches ^[a-z][a-z0-9-]{0,31}$, recordId is 16 hex characters; the renderer checks appId against its registry.

export const appIpc = {
  "app:info": invoke<[], AppInfo>(),
  "app:cli-info": invoke<[], CliInfo>(),
  "app:ready": invoke<[], void>(),                       // main then flushes queued app:deep-link
  "app:deep-link": event<DeepLink>(),
  "menu:set-context": invoke<[MenuContext], void>(),
  "menu:command": event<string>(),                       // command id; renderer checks it is active
  "window:set-guard": invoke<[message: string | null], void>(),
  "window:close-requested": event(),
  "window:confirm-close": invoke<[], void>(),
  "window:toggle-fullscreen": invoke<[], void>(),
  "window:run": invoke<[MenuAction], void>(),            // a menu action; reload and dev tools are refused when packaged
  "window:get-state": invoke<[], WindowFrameState>(),
  "window:state-changed": event<WindowFrameState>(),
  "log:write": invoke<[level: "info" | "warn" | "error", message: string], void>(),  // max 2 000 chars, 20/min
  "links:open": invoke<[LinkKey], void>(),
  "app:get-launch-options": invoke<[], LaunchInfo>(),
  "app:set-launch-options": invoke<[LaunchOptions], void>(),   // applies on the next start
} as const;
