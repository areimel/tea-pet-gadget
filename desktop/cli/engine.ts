// The engine for one command: started on first use and stopped when the command ends, Ctrl+C included.
import type { CommandContext } from "./command";

let started = false;

/** Call at the top of run() in any command that reads content, checks, builds or touches the tools. */
export async function useEngine(ctx: CommandContext): Promise<void> {
  if (started) return;
  started = true;
  const { startEngine, stopEngine } = await import("../electron/features/engine/engine");
  startEngine({ watch: false });
  ctx.onCleanup(async () => { started = false; await stopEngine(); });
}
