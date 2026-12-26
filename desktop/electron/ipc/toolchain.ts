import { handle } from "./handle";
import { notBuilt } from "./notBuilt";
import { v } from "./validate";

const target = v.oneOf(["basic", "full"] as const);

export function register(): void {
  handle("toolchain:state", v.none, notBuilt("toolchain:state"));
  handle("toolchain:install", v.args(target), notBuilt("toolchain:install"));
  handle("toolchain:cancel", v.none, notBuilt("toolchain:cancel"));
  handle("toolchain:repair", v.none, notBuilt("toolchain:repair"));
  handle("toolchain:remove", v.none, notBuilt("toolchain:remove"));
}
