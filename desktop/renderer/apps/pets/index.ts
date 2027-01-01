import { lazy } from "react";
import type { AppDefinition } from "../types";

export const pets: AppDefinition = {
  id: "pets",
  group: "customise",
  name: "Pets",
  icon: "paw",
  summary: "Edit the pets and choose the active one",
  component: lazy(() => import("./PetsApp")),
  // Save is a menu accelerator. Undo and redo are handled by the page outside text fields, so typing keeps its own undo.
  commands: [
    { id: "pets.save", label: "Save", group: "Pets", accelerator: "CmdOrCtrl+S" },
    { id: "pets.undo", label: "Undo", group: "Pets", accelerator: "CmdOrCtrl+Z", outsideTextFields: true },
    { id: "pets.redo", label: "Redo", group: "Pets", accelerator: "CmdOrCtrl+Shift+Z", outsideTextFields: true },
  ],
};
