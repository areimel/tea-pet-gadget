import type { UpdateState } from "../../shared/ipc/update";
import { badgeModel } from "./updateViewModel";

/** A quiet chip in the header: the new version number, or where the update is. Renders nothing when there is no news. */
export function UpdateBadge({ state, onOpen }: { state: UpdateState | null; onOpen(): void }) {
  const m = badgeModel(state);
  if (!m) return null;
  const versionFirst = m.label === "available";
  return (
    <button type="button" title={m.title} aria-label={m.title} onClick={onOpen}
      className="update-chip h-7 bg-dusk-field px-2 text-sm font-semibold whitespace-nowrap text-cream hover:bg-dusk-hover max-[760px]:max-w-36 max-[760px]:truncate">
      {versionFirst
        ? <><strong className="font-extrabold text-focus-dusk">{m.version}</strong> {m.label}</>
        : m.label}
    </button>
  );
}
