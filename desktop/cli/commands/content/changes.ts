// What has changed since the firmware last installed from this computer: what the app's Home screen lists.
import { editedTeaCount, teaChanges } from "../../../shared/edits/teaChanges";
import { defineCommand } from "../../command";
import { store } from "../../doc";

const day = (time: number | null): string => new Date(time ?? 0).toISOString().slice(0, 10);

export const changes = defineCommand({
  name: "content changes",
  summary: "Show what you have changed since the firmware you last installed from here.",
  details: "With nothing installed from this computer yet, your content is compared with the shipped content. "
    + "Installing with the app or with 'device install' sets the point to compare with. After installing an official "
    + "release of another version than this app's firmware, what it holds is not known, so the original content is compared.",
  examples: ["tea-pet content changes", "tea-pet content changes --json"],
  changes: "nothing",
  run: async (ctx) => {
    const content = await store(ctx);
    const { readBaseline } = await import("../../../electron/features/flash/installRecord");
    const { teas, ...baseline } = await readBaseline();
    const list = teaChanges(teas, (await content.read("teas")).text);
    return {
      ...baseline,
      editedTeas: editedTeaCount(list),
      teaChanges: list.map(({ key, tea, what, from, to }) => ({ key, tea, what, from, to })),
    };
  },
  text: (data) => [
    data.from !== "installed" ? "Nothing has been installed from here yet, so this is compared with the shipped content."
      : data.contentKnown ? `Compared with version ${data.version}, installed ${day(data.installedAt)}.`
        : `Compared with the original teas of this app; your gadget has firmware ${data.version}, installed ${day(data.installedAt)}.`,
    ...(data.sourceChanged && data.contentKnown ? ["The app's firmware has changed since that install."] : []),
    ...data.teaChanges.map((c) => `  ${c.what}: ${c.from} -> ${c.to}`),
    ...data.changedItems.map((id) => `  Changed: ${id}`),
    ...(data.teaChanges.length + data.changedItems.length > 0 ? []
      : [data.contentKnown ? "No changes." : "No differences from the original content."]),
  ].join("\n"),
});
