import { buildService } from "../features/engine/build";
import { handle } from "./handle";
import { v } from "./validate";

export function register(): void {
  handle("build:state", v.none, () => buildService().state());
  handle("build:start", v.none, () => buildService().start());
  handle("build:cancel", v.none, () => buildService().cancel());
  handle("build:log", v.none, () => buildService().logLines());
}
