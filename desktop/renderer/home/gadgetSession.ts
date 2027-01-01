/** What happens to the virtual gadget's session when the teas, or the chosen one, change under it. */
import { newGadget, selectTea, type GadgetState, type GadgetTea } from "../../shared/gadget";

export interface GadgetTeaChoice {
  teas: readonly GadgetTea[];
  /** The chosen tea's place in `teas`; null when the gadget cannot run it. */
  selected: number | null;
}

/** The place of the chosen tea among the teas the gadget can run, given how many of the file's teas those are. */
export function gadgetIndex<T>(all: readonly T[] | null, selected: number, runnable: (teas: readonly T[]) => readonly unknown[]): number | null {
  const tea = all?.[selected];
  if (!all || tea === undefined || runnable([tea]).length === 0) return null;
  return runnable(all.slice(0, selected)).length;
}

const chosenName = (c: GadgetTeaChoice): string | undefined => (c.selected === null ? undefined : c.teas[c.selected]?.name);

/**
 * A newly chosen tea starts over on it. Otherwise the session stays while its tea is still there (found by
 * name) and still has the steep it is on; if not, it starts over. Returns `s` itself when nothing changes.
 */
export function nextSession(s: GadgetState, before: GadgetTeaChoice, after: GadgetTeaChoice, now: number): GadgetState {
  const { teas, selected } = after;
  const name = chosenName(after);
  const picked = before.teas === teas && before.selected !== selected;
  if (selected !== null && name !== undefined && (picked || name !== chosenName(before))) return selectTea(s, selected, teas, now);

  const old = before.teas[s.tea];
  if (!old) return s;
  const index = teas[s.tea]?.name === old.name ? s.tea : teas.findIndex((t) => t.name === old.name);
  const tea = teas[index];
  if (!tea) return newGadget(now, selected ?? 0);
  if (s.session !== "idle" && s.steep >= tea.steeps.length) return newGadget(now, index);
  // A changed time may no longer be nearly over; the next tick sets the flag again if it is.
  const almost = s.almost && tea.steeps[s.steep] === old.steeps[s.steep];
  return index === s.tea && almost === s.almost ? s : { ...s, tea: index, view: index, almost };
}
