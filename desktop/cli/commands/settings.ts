import { defineCommand, type Command, type CommandContext } from "../command";
import { confirmed } from "../context";
import { failed, usageError } from "../errors";
import { defaultSettings, healSettings, healSettingsPatch, type Settings } from "../../shared/settings";
import { CONTRASTS, MODES, THEMES } from "../../shared/theme";

type Name = keyof Settings;

const names = (): Name[] => Object.keys(defaultSettings()) as Name[];
const themes = THEMES.map((t) => t.id).join(", ");
const contrasts = CONTRASTS.map((c) => c.id).join(", ");
const YES_NO = "yes, no";
const YES = ["yes", "true", "on"];
const NO = ["no", "false", "off"];

/** What each setting takes, in words. A new setting does not compile until it is described here. */
const ALLOWED: Record<Name, string> = {
  lightTheme: themes, darkTheme: themes,
  mode: ["system", ...MODES].join(", "),
  lightContrast: contrasts, darkContrast: contrasts,
  accent: "a colour such as #3366ff, or none",
  notifications: YES_NO, keepOnTop: YES_NO, autoCheckUpdates: YES_NO,
  skippedVersion: "a version such as 1.2.3, or none",
};

function toName(text: string): Name {
  const name = names().find((n) => n === text);
  if (!name) throw usageError(`There is no setting called '${text}'. The settings are: ${names().join(", ")}.`);
  return name;
}

/** The typed word as the value the app's own check (healSettingsPatch) is given. */
function parseValue(name: Name, text: string): unknown {
  const fallback = defaultSettings()[name];
  if (typeof fallback === "boolean") return YES.includes(text) ? true : NO.includes(text) ? false : text;
  return fallback === null && text === "none" ? null : text;
}

const describe = (name: Name, settings: Settings) => ({ name, value: settings[name], allowed: ALLOWED[name] });
const shown = (value: unknown): string => (value === null ? "none" : String(value));

async function stored() {
  return await import("../../electron/store/settingsStore");
}

/** The value of one setting as the file has it now (a failed save leaves the old one). */
async function onDisk(name: Name): Promise<unknown> {
  const { readJsonFile } = await import("../../electron/store/jsonStore");
  const read = readJsonFile("settings.json");
  return (read.status === "ok" ? healSettings(read.value) : defaultSettings())[name];
}

const get = defineCommand({
  name: "settings get",
  summary: "Show the app's settings, or one of them.",
  args: [{ name: "name", description: "The setting; leave it out to see them all" }],
  examples: ["tea-pet settings get", "tea-pet settings get mode --json"],
  changes: "nothing",
  run: async (ctx: CommandContext) => {
    const wanted = ctx.args.string("name");
    const name = wanted === undefined ? undefined : toName(wanted);
    const settings = (await stored()).getSettings();
    return name ? [describe(name, settings)] : names().map((n) => describe(n, settings));
  },
});

const set = defineCommand({
  name: "settings set",
  summary: "Change one of the app's settings.",
  details: "An open app picks the change up at once. 'tea-pet settings get' lists the settings and what each takes.",
  args: [
    { name: "name", description: "The setting", required: true },
    { name: "value", description: "The new value; 'none' clears the accent or the skipped version", required: true },
  ],
  examples: ["tea-pet settings set mode dark", "tea-pet settings set notifications no", "tea-pet settings set accent none"],
  changes: "settings",
  run: async (ctx: CommandContext) => {
    const name = toName(ctx.args.required("name"));
    const text = ctx.args.required("value");
    const patch = healSettingsPatch({ [name]: parseValue(name, text) });
    if (!(name in patch)) throw usageError(`'${text}' is not allowed for ${name}. Allowed: ${ALLOWED[name]}.`);
    const store = await stored();
    if (store.settingsAreNewer()) throw failed("The settings were saved by a newer version of the app, so they were left alone.");
    const before = store.getSettings()[name];
    const value = store.updateSettings(patch)[name];
    if (await onDisk(name) !== value) throw failed("The settings could not be saved.");
    return { name, value, changed: value !== before };
  },
  text: (d) => (d.changed ? `${d.name} is now ${shown(d.value)}.` : `${d.name} was already ${shown(d.value)}.`),
});

const reset = defineCommand({
  name: "settings reset",
  summary: "Put every setting back to how it was when the app was installed.",
  details: "Your teas, pets, themes and tools are not touched.",
  examples: ["tea-pet settings reset --yes"],
  changes: "settings",
  destructive: true,
  run: async (ctx: CommandContext) => {
    await confirmed(ctx, "Reset all settings?");
    return { settings: (await stored()).resetSettings() };
  },
  text: () => "The settings are back to their defaults.",
});

export const commands: readonly Command[] = [get, set, reset];
