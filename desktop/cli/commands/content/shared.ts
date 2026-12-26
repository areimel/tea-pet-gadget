// What the content commands have in common: the <item> argument, key paths and the text of a check.
import type { ContentId } from "../../../shared/ipc/content";
import { type KeyPath, parseKeyPath } from "../../../shared/yaml";
import type { ArgSpec, CommandContext } from "../../command";
import { type CheckSummary, contentId } from "../../doc";
import { usageError } from "../../errors";

export const ITEM_ARG: ArgSpec = {
  name: "item", description: "teas, title, pet:<name> or theme:<name> (content list shows them)", required: true,
};

export const itemOf = (ctx: CommandContext): ContentId => contentId(ctx.args.required("item"));

/** A key path written as the checker's messages write it: teas[0].temp_c */
export function keyPathOf(text: string): KeyPath {
  let path: KeyPath = [];
  try {
    path = parseKeyPath(text);
  } catch {
    // Said below, in plain words.
  }
  if (path.length === 0) throw usageError(`'${text}' is not a key path. Write it like teas[0].temp_c or animations.idle.fps.`);
  return path;
}

export const problemLine = (p: CheckSummary["problems"][number]): string =>
  `Problem in ${p.file || "your content"} at ${p.where || "the top"}: ${p.message}`;
