// Faults found by this suite and not yet fixed. Each is `it.fails`: when one is fixed its test starts to fail,
// and `.fails` is then taken off.
import { afterAll, describe, expect, it } from "vitest";
import { run, sandbox, start } from "./helpers";

const box = sandbox();
afterAll(box.remove);

describe("known faults", () => {
  // cli/args.ts, readOptions: any value beginning with "-" is taken for a missing one, the lone "-" included.
  it.fails("content write takes '--file -', as its help says", async () => {
    const shown = await box.ok(["content", "show", "teas"]);
    await box.ok(["content", "write", "teas", "--file", "-", "--revision", shown.revision], { input: shown.text });
  });

  // cli/context.ts, readStream ignores ctx.signal: run.ts waits 10 s for it, then main.ts another 5 s.
  it.skipIf(process.platform === "win32").fails("Ctrl+C while waiting for standard input ends promptly", async () => {
    const child = start(["content", "write", "teas", "--file=-", "--data-dir", box.data], box.dir);
    const ended = new Promise((done) => child.on("close", done));
    // Long enough for the command to be reading; standard input is never closed.
    await new Promise((done) => setTimeout(done, 1500));
    const at = Date.now();
    child.kill("SIGINT");
    expect(await ended).toBe(130);
    expect(Date.now() - at).toBeLessThan(3000);
  });

  // cli/paths.ts, resolveDataDir: `flag || env` treats an empty --data-dir (an unset shell variable) as none,
  // so a command meant for another folder changes the real one. Only `data path` is run here.
  it.fails("an empty --data-dir is refused", async () => {
    const r = await run(["data", "path", "--data-dir="], box.dir);
    expect(r.code).toBe(2);
  });
});
