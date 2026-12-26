import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PassThrough } from "node:stream";
import { runCli, type CliIo } from "../../cli/run";

export async function cli(argv: string[], extra: Partial<CliIo> & { input?: string } = {}) {
  const { input, ...rest } = extra;
  const stdin = new PassThrough();
  stdin.end(input ?? "");
  const stdout = new PassThrough();
  const stderr = new PassThrough();
  let out = "";
  let err = "";
  stdout.on("data", (c) => { out += String(c); });
  stderr.on("data", (c) => { err += String(c); });
  const code = await runCli(argv, { stdin, stdout, stderr, env: {}, cwd: "/tmp", ...rest });
  return { code, out, err };
}

/** A new folder under the temporary one; the test removes it. */
export const tempDir = (prefix: string): Promise<string> => mkdtemp(join(tmpdir(), prefix));
