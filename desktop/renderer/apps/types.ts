import type { ComponentType, LazyExoticComponent } from "react";
import type { CommandSpec } from "../../shared/commands";
import type { IconName } from "../components/common/Icon";

/** The sidebar group a section is listed under. */
export type AppGroup = "customise" | "gadget" | "developer";

export interface AppDefinition {
  id: string;                     // ^[a-z][a-z0-9-]{0,31}$, also the CSS prefix and command prefix
  group?: AppGroup;
  name: string;                   // "Notes"
  icon: IconName;
  summary: string;                // one line: what the section is for
  component: LazyExoticComponent<ComponentType>;   // lazy(() => import("./NotesApp"))
  commands?: readonly CommandSpec[];               // static; ids start with `${id}.`
}
