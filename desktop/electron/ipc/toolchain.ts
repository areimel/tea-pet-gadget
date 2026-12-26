import { buildService } from "../features/engine/build";
import { toolchain } from "../features/engine/toolchain";
import { handle } from "./handle";
import { v } from "./validate";

const BUILDING = new Set(["preparing", "validating", "compiling", "packaging"]);
/** Repairing or removing the tools under a running build would break it halfway. */
async function refuseDuringBuild(): Promise<void> {
  if (BUILDING.has((await buildService().state()).phase)) throw new Error("A build is running. Cancel it or wait for it to finish first.");
}

const target = v.oneOf(["basic", "full"] as const);

// install, repair and remove answer when the work has ended; a failure is in the state, not thrown.
export function register(): void {
  handle("toolchain:state", v.none, () => toolchain().state());
  handle("toolchain:install", v.args(target), (t) => toolchain().install(t));
  handle("toolchain:cancel", v.none, () => toolchain().cancel());
  handle("toolchain:repair", v.none, async () => { await refuseDuringBuild(); return toolchain().repair(); });
  handle("toolchain:remove", v.none, async () => { await refuseDuringBuild(); return toolchain().remove(); });
}
