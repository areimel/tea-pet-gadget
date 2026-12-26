import { appIpc } from "./app"; import { dataIpc } from "./data"; import { settingsIpc } from "./settings";
import { updateIpc } from "./update";
import { flashIpc } from "./flash"; import { toolchainIpc } from "./toolchain";
import { contentIpc } from "./content"; import { buildIpc } from "./build";
import type { InvokeSpec, DropSpec, EventSpec } from "./define";

export const IPC_PARTS = {
  app: appIpc, data: dataIpc, settings: settingsIpc, update: updateIpc,
  flash: flashIpc, toolchain: toolchainIpc, content: contentIpc, build: buildIpc,
} as const;
export const IPC = {
  ...appIpc, ...dataIpc, ...settingsIpc, ...updateIpc, ...flashIpc, ...toolchainIpc, ...contentIpc, ...buildIpc,
} as const;
type Ipc = typeof IPC;
type ChannelsOf<K> = { [C in keyof Ipc]: Ipc[C] extends K ? C : never }[keyof Ipc];
export type InvokeChannel = ChannelsOf<InvokeSpec<any, any>>;
export type DropChannel = ChannelsOf<DropSpec<any>>;
export type EventChannel = ChannelsOf<EventSpec<any>>;
export type ArgsOf<C extends InvokeChannel> = Ipc[C] extends InvokeSpec<infer A, any> ? A : never;
export type ResultOf<C extends InvokeChannel | DropChannel> =
  Ipc[C] extends InvokeSpec<any, infer R> ? R : Ipc[C] extends DropSpec<infer R> ? R : never;
export type PayloadOf<E extends EventChannel> = Ipc[E] extends EventSpec<infer P> ? P : never;
export type ChannelKind = Ipc[keyof Ipc]["kind"];
