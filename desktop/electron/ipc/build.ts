import { handle } from "./handle";
import { notBuilt } from "./notBuilt";
import { v } from "./validate";

export function register(): void {
  handle("build:state", v.none, notBuilt("build:state"));
  handle("build:start", v.none, notBuilt("build:start"));
  handle("build:cancel", v.none, notBuilt("build:cancel"));
  handle("build:log", v.none, notBuilt("build:log"));
}
