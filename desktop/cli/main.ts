// The `tea-pet` program. Never calls process.exit after writing (it cuts off piped output): it sets the exit
// code and lets the program end by itself.
import { EXIT } from "./errors";
import { runCli } from "./run";

const controller = new AbortController();
process.exitCode = EXIT.failed; // if a command stops without ever finishing, that is a failure

function interrupt(): void {
  process.exitCode = EXIT.cancelled;
  controller.abort();
  // A second Ctrl+C ends the program at once: nothing listens for it any more.
  process.removeListener("SIGINT", interrupt);
  process.removeListener("SIGTERM", interrupt);
}
process.on("SIGINT", interrupt);
process.on("SIGTERM", interrupt);

// `tea-pet ... | head` closes the pipe early; that is not an error.
for (const stream of [process.stdout, process.stderr]) {
  stream.on("error", (e: NodeJS.ErrnoException) => { if (e.code !== "EPIPE") throw e; });
}

void runCli(process.argv.slice(2), {
  stdin: process.stdin, stdout: process.stdout, stderr: process.stderr,
  env: process.env, cwd: process.cwd(), signal: controller.signal,
}).then((code) => {
  process.exitCode = code;
  // Something cancelled may still hold the program open; this timer does not hold it open itself.
  if (controller.signal.aborted) setTimeout(() => process.exit(code), 5000).unref();
});
