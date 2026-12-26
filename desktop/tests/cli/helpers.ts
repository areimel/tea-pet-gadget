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
