// Writes a build tree from the content store's current state.
import type { ContentStore } from "./contentStore";
import { CONFIG_FILE, derivedConfig, overlayPlan, syncTree } from "./overlay";

/**
 * Holds the store's lock throughout, so a save during the copy cannot leave a mixed tree, and two processes never
 * write a tree at once. Whoever goes on to use the tree holds a lock of its own (the build's, the check's).
 */
export function writeTree(store: ContentStore, destDir: string, o: { allPets: boolean }): Promise<string> {
  return store.locked(async () => {
    const { sourceFiles, userFiles, activePet, activeTheme } = await store.snapshot();
    if (!activePet || !activeTheme) throw new Error("There is no pet or theme to build with");
    const plan = overlayPlan(sourceFiles, userFiles, { activePet, activeTheme, allPets: o.allPets });
    await syncTree(plan, destDir, async ({ path, from }) => {
      if (from === "user") return store.readUser(path);
      if (from === "source") return store.readSource(path);
      return derivedConfig(String(await store.readSource(CONFIG_FILE)), activeTheme);
    });
    return destDir;
  });
}
