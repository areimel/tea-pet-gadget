// Writes the website's copy of the `tea-pet` guide, both made from the command declarations:
// web/src/content/cli-reference.json and web/public/llms.txt. With --check it writes nothing and exits 1
// when a committed file differs. The guide is bundled from cli/guide on the fly, so a stale or missing
// dist-electron cannot produce stale docs. tests/cliDocs.test.ts imports the two render functions.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { projectDefine, projectFacts } from "./lib/projectConfig.mjs";

const desktop = fileURLToPath(new URL("..", import.meta.url));

export const REFERENCE_PATH = resolve(desktop, "../web/src/content/cli-reference.json");
export const LLMS_PATH = resolve(desktop, "../web/public/llms.txt");

export const renderReference = (guide) => `${JSON.stringify(guide, null, 2)}\n`;

/** llms.txt: a title, a one-line summary, then the Markdown guide without its own title. */
export function renderLlms(guide, markdown, website = projectFacts().website) {
  const summary = guide.product.description.split(". ")[0].replace(/\.$/, "");
  return [
    `# ${guide.product.name}`,
    "",
    `> ${summary}.`,
    "",
    `The same reference as a web page: ${website.replace(/\/+$/, "")}/cli/`,
    "",
    markdown.replace(/^# .*\n+/, "").trimEnd(),
    "",
  ].join("\n");
}

async function generate() {
  const { build } = await import("esbuild");
  const { version } = JSON.parse(readFileSync(resolve(desktop, "package.json"), "utf8"));
  const temp = mkdtempSync(join(tmpdir(), "tea-pet-docs-"));
  try {
    const outfile = join(temp, "guide.cjs");
    await build({
      stdin: { contents: 'export { buildGuide, renderGuideMarkdown } from "./cli/guide";', resolveDir: desktop, loader: "ts" },
      outfile,
      bundle: true,
      platform: "node",
      format: "cjs",
      target: "node22",
      external: ["electron", "serialport", "@serialport/*", "@napi-rs/canvas"],
      define: { ...projectDefine(), __APP_VERSION__: JSON.stringify(version) },
      logLevel: "warning",
    });
    const { buildGuide, renderGuideMarkdown } = createRequire(import.meta.url)(outfile);
    const guide = await buildGuide({ version });
    return [
      [REFERENCE_PATH, renderReference(guide)],
      [LLMS_PATH, renderLlms(guide, renderGuideMarkdown(guide))],
    ];
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

const read = (path) => {
  try {
    return readFileSync(path, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
};

async function main(check) {
  const files = await generate();
  if (!check) {
    for (const [path, text] of files) writeFileSync(path, text);
    console.log(`Wrote ${files.map(([path]) => path).join(" and ")}`);
    return;
  }
  const stale = files.filter(([path, text]) => read(path) !== text).map(([path]) => path);
  if (stale.length) {
    console.error(`Out of date: ${stale.join(", ")}\nRun 'pnpm docs:cli' in desktop/ and commit the result.`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main(process.argv.includes("--check"));
}
