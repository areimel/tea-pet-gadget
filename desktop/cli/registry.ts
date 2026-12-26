// The one list of commands, by group. A group's file is loaded only when one of its words is typed, so keep
// heavy imports inside run(). New commands go in their group's file under commands/; this list does not change.
import type { Command } from "./command";

export interface Group {
  name: string;
  description: string;
  /** The first words of this group's commands: how the group to load is found. */
  words: readonly string[];
  load(): Promise<readonly Command[]>;
}

const group = (name: string, description: string, load: () => Promise<{ commands: readonly Command[] }>, words: readonly string[] = [name]): Group =>
  ({ name, description, words, load: async () => (await load()).commands });

export const GROUPS: readonly Group[] = [
  group("overview", "Where things are", () => import("./commands/overview"), ["version", "data", "links"]),
  group("status", "What is set up and what is not", () => import("./commands/status")),
  group("content", "Teas, pets, themes and title cards as files", () => import("./commands/content")),
  group("tea", "Teas and their steep times", () => import("./commands/tea")),
  group("pet", "Pets", () => import("./commands/pet")),
  group("theme", "Screen themes", () => import("./commands/theme")),
  group("pack", "Share content as a pack", () => import("./commands/pack")),
  group("tools", "The tools that check and build firmware", () => import("./commands/tools")),
  group("build", "Build your own firmware", () => import("./commands/build")),
  group("firmware", "Ready-made and built firmware", () => import("./commands/firmware")),
  group("device", "The device on USB", () => import("./commands/device")),
  group("settings", "The app's settings", () => import("./commands/settings")),
  group("update", "Updates to the app", () => import("./commands/update")),
  group("preview", "Pictures of the device's screens", () => import("./commands/preview")),
  group("mcp", "Serve the commands to an AI assistant", () => import("./commands/mcp")),
  group("guide", "A guide for people and AI assistants", () => import("./commands/guide")),
];
