// Content validation wired to the real trees and tools.
import type { ValidationResult } from "../../../shared/ipc/content";
import { log } from "../logger";
import { runProcess } from "./process";
import { withLock } from "./processLock";
import { pythonPath, toolEnv, toolchainState } from "./toolchain";
import { checkTree, createValidator } from "./validateCore";
import { lockFile, prepareTree } from "./workspace";

/** The checker on any tree, with the private Python. */
export const runCheck = (tree: string, python: string, signal: AbortSignal): Promise<ValidationResult> =>
  checkTree(tree, { python, env: toolEnv(), run: (o) => runProcess(o), log: (m) => log.warn("validate", m) }, signal);

const CHECK_WAIT_MS = 30_000;

const validator = createValidator({
  // Waits for the first look at what is installed: just after start the level is not known yet.
  python: async () => { await toolchainState(); return pythonPath(); },
  // The tree is written inside the lock, with the check: another program must not rewrite it half way.
  tree: async () => "",
  check: (_tree, python, signal) => withLock(lockFile("check"),
    async () => runCheck(await prepareTree("check"), python, signal),
    { waitMs: CHECK_WAIT_MS, what: "checking your content", signal }),
});

export const validateContent = (): Promise<ValidationResult> => validator.validate();
export const shutdownValidation = (): Promise<void> => validator.shutdown();
