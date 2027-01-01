import { lazy } from "react";
import type { AppDefinition } from "../apps/types";

/** Home is not in the registry (it has no number and no sidebar group), but owns commands like any section. */
export const home: AppDefinition = {
  id: "home",
  name: "Home",
  icon: "home",
  summary: "Your gadget and what is not on it yet",
  component: lazy(() => import("./HomeScreen")),
  // Save is a menu accelerator. Undo and redo are handled by the page outside text fields, so typing keeps its own undo.
  commands: [
    { id: "home.save", label: "Save", group: "Home", accelerator: "CmdOrCtrl+S" },
    { id: "home.undo", label: "Undo", group: "Home", accelerator: "CmdOrCtrl+Z", outsideTextFields: true },
    { id: "home.redo", label: "Redo", group: "Home", accelerator: "CmdOrCtrl+Shift+Z", outsideTextFields: true },
  ],
};
