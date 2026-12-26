// A fingerprint of what a build would be made from: the source's version and every file the user's content changes.
import type { ContentStore } from "./contentStore";
import { CONFIG_FILE, derivedConfig, overlayPlan } from "./overlay";
import type { SourceInfo } from "./source";
import { sha256 } from "./sourceFs";

export function buildPlanHash(store: ContentStore, source: SourceInfo): Promise<string> {
  return store.locked(async () => {
    const { sourceFiles, userFiles, activePet, activeTheme } = await store.snapshot();
    if (!activePet || !activeTheme) throw new Error("There is no pet or theme to build with");
    const parts = [source.version, source.commit];
    for (const { path, from } of overlayPlan(sourceFiles, userFiles, { activePet, activeTheme })) {
      if (from === "source") parts.push(path);              // the source's own files change only with its version
      else if (from === "user") parts.push(path, sha256(await store.readUser(path)));
      else parts.push(path, sha256(derivedConfig(String(await store.readSource(CONFIG_FILE)), activeTheme)));
    }
    return sha256(parts.join("\n"));
  });
}
