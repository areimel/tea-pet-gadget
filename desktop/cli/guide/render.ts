// The guide as Markdown or as plain text. One outline, two sets of marks.
import { table } from "../output";
import type { Guide, GuideCommand } from "./build";

interface Marks {
  heading(level: 1 | 2 | 3 | 4, text: string): string;
  code(text: string): string;
  bullet(text: string): string;
  /** Command lines shown as they are typed. */
  block(lines: readonly string[]): string[];
  rows(rows: readonly (readonly [string, string])[]): string[];
}

const MARKDOWN: Marks = {
  heading: (level, text) => `${"#".repeat(level)} ${text}`,
  code: (text) => `\`${text}\``,
  bullet: (text) => `- ${text}`,
  block: (lines) => ["```sh", ...lines, "```"],
  rows: (rows) => rows.map(([name, text]) => `- \`${name}\`: ${text}`),
};

const TEXT: Marks = {
  heading: (level, text) => (level < 3 ? text.toUpperCase() : level === 3 ? `== ${text}` : `-- ${text}`),
  code: (text) => text,
  bullet: (text) => `- ${text}`,
  block: (lines) => lines.map((l) => `    ${l}`),
  rows: (rows) => table(rows.map((r) => [...r])).map((l) => `  ${l}`),
};

function note(spec: { description: string; choices: string[] | null; default?: unknown; required: boolean }): string {
  const extra = [
    spec.required ? "needed" : "",
    spec.choices ? `one of: ${spec.choices.join(", ")}` : "",
    spec.default !== undefined && spec.default !== null && spec.default !== false ? `default: ${String(spec.default)}` : "",
  ].filter(Boolean).join("; ");
  return extra ? `${spec.description} (${extra})` : spec.description;
}

const flagName = (f: { name: string; type: string }): string => `--${f.name}${f.type === "boolean" ? "" : ` <${f.type}>`}`;

function command(m: Marks, program: string, c: GuideCommand): string[] {
  const part = (title: string, lines: string[]): string[] => (lines.length ? ["", `${title}:`, "", ...lines] : []);
  return [
    "",
    m.heading(4, `${program} ${c.name}`),
    "",
    c.summary,
    ...(c.details ? ["", c.details] : []),
    "",
    ...m.block([c.usage]),
    ...part("Arguments", m.rows(c.args.map((a) => [a.variadic ? `${a.name}...` : a.name, note(a)]))),
    ...part("Options", m.rows(c.flags.map((f) => [flagName(f), note(f)]))),
    ...part("Example", c.examples.length ? m.block(c.examples.slice(0, 1)) : []),
    "",
    `Changes: ${c.changes}.${c.destructive ? " Needs --yes (or an answer at the question)." : ""}${c.overwrites ? " Replacing a file that is already there needs --yes." : ""}${c.longRunning ? " Can take a long time." : ""}`,
  ];
}

function render(m: Marks, guide: Guide): string {
  const { product } = guide;
  return [
    m.heading(1, `${product.name}: the ${product.command} command line`),
    "",
    product.description,
    ...(guide.version ? ["", `Version ${guide.version}.`] : []),
    "", m.heading(2, "Ideas"),
    ...guide.concepts.flatMap((c) => ["", m.heading(3, c.title), "", c.text]),
    "", m.heading(2, "Typical jobs"),
    ...guide.workflows.flatMap((w) => ["", m.heading(3, w.title), "", ...w.steps.map((s, i) =>
      `${i + 1}. ${s.text}${s.command ? ` ${m.code(`${product.command} ${s.command}`)}` : ""}`)]),
    "", m.heading(2, "Rules for assistants"), "",
    ...guide.rules.map(m.bullet),
    "", m.heading(2, "Exit codes"), "",
    ...m.rows(guide.exitCodes.map((e) => [String(e.code), e.meaning])),
    "", m.heading(2, "Options for every command"), "",
    ...m.rows(guide.globalFlags.map((f) => [flagName(f), note(f)])),
    "", m.heading(2, "Commands"),
    ...guide.groups.flatMap((g) => [
      "", m.heading(3, `${g.description} (${g.name})`),
      ...g.commands.flatMap((c) => command(m, product.command, c)),
    ]),
    "",
  ].join("\n");
}

export const renderGuideMarkdown = (guide: Guide): string => render(MARKDOWN, guide);
export const renderGuideText = (guide: Guide): string => render(TEXT, guide);
