// One build, step by step: sync the tree, check it, compile, package, register. Everything it touches is passed in.
import { join } from "node:path";
import type { ValidationResult } from "../../../shared/ipc/content";
import type { BuildContent } from "./baseline";
import type { BuildEvent, StepPhase } from "./buildState";
import type { RunOptions, RunResult } from "./process";
import type { Command } from "./toolchainPaths";

export interface StepDeps {
  envName: string;                                   // the PlatformIO env, which is the board id
  prepareTree(): Promise<string>;
  planHash(): Promise<string>;                       // of what a build made now would hold
  python(): string | null;
  toolEnv(): Record<string, string>;
  pioCommand(): Command;
  check(tree: string, python: string, signal: AbortSignal): Promise<ValidationResult>;
  run(o: RunOptions): Promise<RunResult>;
  makeOutputDir(): Promise<string>;
  removeDir(dir: string): Promise<void>;
  capture(tree: string): Promise<BuildContent>;      // what the tree holds, before anything can change it
  register(dir: string): Promise<{ id: string }>;    // the saved image set
}

export interface StepInput { version: string; commit: string; signal: AbortSignal }
export interface StepHooks {
  event(e: BuildEvent): void;
  line(text: string): void;
}

export const BUILD_ERRORS: Record<StepPhase, string> = {
  preparing: "Your content could not be prepared for building. The details are in the log.",
  validating: "The content check found problems. Fix them, then build again.",
  compiling: "The firmware did not compile. The details are in the log.",
  packaging: "The finished firmware could not be packaged. The details are in the log.",
};

export const VERSION_VARIABLE = "TEAPET_FIRMWARE_VERSION";  // scripts/config/boards.py reads it
const COMPILE_LINE = /^Compiling \S+\.o$/;                  // PlatformIO's one line per source file

/** A failure the log already explains; `phase` picks the sentence the page shows. */
export class BuildFailure extends Error {
  constructor(readonly phase: StepPhase, detail: string) { super(detail); }
}

export interface BuiltResult {
  planHash: string | null;                           // null when the content changed while the tree was copied
  image: string;                                     // the saved image set's id
  content: BuildContent;
}

export async function runBuildSteps(d: StepDeps, input: StepInput, hooks: StepHooks): Promise<BuiltResult> {
  const { signal, version } = input;
  let phase: StepPhase = "preparing";
  const enter = (next: StepPhase): void => {
    signal.throwIfAborted();
    phase = next;
    hooks.event({ type: "phase", phase });
  };
  const python = d.python();
  async function program(command: string, args: string[], cwd: string, env: Record<string, string>): Promise<void> {
    const { code, signal: killed } = await d.run({
      command, args, cwd, env, signal,
      onLine: (line) => {
        if (phase === "compiling" && COMPILE_LINE.test(line)) hooks.event({ type: "compiled" });
        hooks.line(line);
      },
    });
    signal.throwIfAborted();
    if (code !== 0) throw new BuildFailure(phase, `${args.join(" ")} ended with ${code ?? killed}`);
  }

  let output: string | null = null;
  try {
    if (!python) throw new Error("Python is not installed");
    const before = await d.planHash();
    const tree = await d.prepareTree();
    const planHash = before === (await d.planHash()) ? before : null;
    const content = await d.capture(tree);

    enter("validating");
    const result = await d.check(tree, python, signal);
    signal.throwIfAborted();
    hooks.event({ type: "validation", result });
    if (!result.ok) throw new BuildFailure(phase, result.errors.map((e) => `${e.file} ${e.keyPath}: ${e.message}`).join("\n"));

    enter("compiling");
    const pio = d.pioCommand();
    await program(pio.command, [...pio.args, "run", "-e", d.envName, "-d", tree], tree, { ...d.toolEnv(), [VERSION_VARIABLE]: version });

    enter("packaging");
    output = await d.makeOutputDir();
    await program(python, [
      join(tree, "scripts", "package_firmware.py"), "--project", tree, "--output", output, "--env", d.envName,
      "--version", version, "--commit", input.commit, "--check-version",
    ], tree, d.toolEnv());
    const { id: image } = await d.register(output);
    return { planHash, image, content };
  } catch (e) {
    if (signal.aborted || e instanceof BuildFailure) throw e;
    throw new BuildFailure(phase, e instanceof Error ? e.message : String(e));
  } finally {
    if (output) await d.removeDir(output).catch(() => undefined);
  }
}
