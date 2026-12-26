import { lazy } from "react";
import type { AppDefinition } from "../types";

export const build: AppDefinition = {
  id: "build",
  name: "Build",
  icon: "hammer",
  summary: "Build your own firmware and install it",
  component: lazy(() => import("./BuildApp")),
};
