import { lazy } from "react";
import type { AppDefinition } from "../types";

export const teas: AppDefinition = {
  id: "teas",
  group: "customise",
  name: "Teas",
  icon: "cup",
  summary: "Edit the teas, temperatures and steep times",
  component: lazy(() => import("./TeasApp")),
  // Save is a menu accelerator. Undo and redo are handled by the page outside text fields, so typing keeps its own undo.
  commands: [
    { id: "teas.save", label: "Save", group: "Teas", accelerator: "CmdOrCtrl+S" },
    { id: "teas.undo", label: "Undo", group: "Teas", accelerator: "CmdOrCtrl+Z", outsideTextFields: true },
    { id: "teas.redo", label: "Redo", group: "Teas", accelerator: "CmdOrCtrl+Shift+Z", outsideTextFields: true },
  ],
};
