// What the engine needs from the program it runs in. The app installs an Electron host (electronHost.ts), the
// command line a Node one (cli/host.ts). Nothing below features/ that the command line uses may import "electron".
import type { EventChannel, PayloadOf } from "../../shared/ipc";
import type { Hop } from "./downloadCore";

export type LogLevel = "info" | "warn" | "error";
type Payload<E extends EventChannel> = PayloadOf<E> extends void ? [] : [PayloadOf<E>];

export type Host = {
  /** The data folder: content, trees, toolchain, firmware, settings, logs. */
  userData: string;
  /** The bundled firmware source (resources/source). */
  sourceDir: string;
  /** The pinned Python's lock files (resources/python). */
  pythonResources: string;
  appVersion: string;
  /** False in development, where log lines are also shown. */
  packaged: boolean;
  /** The log file's name in userData/logs: one per program, so two processes never rotate each other's file. */
  logFile: string;
  /** Shows a log line to a developer or a terminal user; the file is written by logger.ts either way. */
  echo(level: LogLevel, line: string): void;
  /** Tells whoever is watching (the page, or a command's progress printer) that something changed. */
  emit<E extends EventChannel>(event: E, ...payload: Payload<E>): void;
  /** One GET with no redirect followed (see downloadCore.ts). */
  openHop(url: string, signal: AbortSignal): Promise<Hop>;
  /** A fetch that refuses redirects when asked to (see netCore.ts). */
  fetch(url: string, init: { signal: AbortSignal; redirect: "error"; credentials: "omit" }): Promise<Response>;
};

let current: Host | null = null;

/** Called once, before anything reads a folder. */
export function setHost(next: Host): void {
  current = next;
}

export function host(): Host {
  if (!current) throw new Error("The host is not set up yet");
  return current;
}
