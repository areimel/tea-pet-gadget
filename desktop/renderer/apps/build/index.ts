import { lazy } from "react";
import type { AppDefinition } from "../types";

export const build: AppDefinition = {
  id: "build",
  group: "gadget",
  name: "Build",
  icon: "hammer",
  summary: "Build your own firmware and install it",
  component: lazy(() => import("./BuildApp")),
  commands: [
    { id: "build.saveContent", label: "Save my content to a file", group: "Build" },
    { id: "build.loadContent", label: "Load content from a file", group: "Build" },
  ],
};
