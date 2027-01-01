import { lazy } from "react";
import type { AppDefinition } from "../types";

export const themes: AppDefinition = {
  id: "themes",
  group: "customise",
  name: "Themes",
  icon: "palette",
  summary: "Recolour and rearrange the screens",
  component: lazy(() => import("./ThemesApp")),
  // Save is a menu accelerator. Undo and redo are handled by the page outside text fields, so typing keeps its own undo.
  commands: [
    { id: "themes.save", label: "Save", group: "Themes", accelerator: "CmdOrCtrl+S" },
    { id: "themes.undo", label: "Undo", group: "Themes", accelerator: "CmdOrCtrl+Z", outsideTextFields: true },
    { id: "themes.redo", label: "Redo", group: "Themes", accelerator: "CmdOrCtrl+Shift+Z", outsideTextFields: true },
  ],
};
