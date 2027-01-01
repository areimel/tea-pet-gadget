// What the changes card says: its title, badge, rows and whether there is anything to install. Pure.

import type { TeaChange } from "../../shared/edits/teaChanges";
import type { Baseline, ContentId } from "../../shared/ipc/content";
import { itemRoute, type SectionId } from "../content/itemRoute";
import type { BuildAndInstallStatus } from "../apps/device/buildAndInstall";

export type ChangeRow =
  | { kind: "tea"; key: string; what: string; from: string; to: string; undo: TeaChange["undo"] }
  | { kind: "item"; key: string; what: string; open: { appId: SectionId; recordId: string | null } | null };

interface ChangesModel {
  title: string;
  badge: string | null;
  rows: ChangeRow[];
  /** The words in place of rows. */
  empty: string | null;
  sourceNote: string | null;
  /** True only when an install record shows there is nothing new. */
  nothingToInstall: boolean;
}

export interface ChangesInput {
  baseline: Baseline | null;
  changes: readonly TeaChange[];
  /** False while the teas cannot be compared. */
  known: boolean;
  /** Names of pets and themes by content id. */
  names: ReadonlyMap<ContentId, string>;
  status: BuildAndInstallStatus;
}

const WORKING: Partial<Record<BuildAndInstallStatus, string>> = {
  preparing: "Building", building: "Building", installing: "Installing",
};

function itemRow(id: ContentId, names: ReadonlyMap<ContentId, string>): ChangeRow {
  const name = names.get(id) ?? id.slice(id.indexOf(":") + 1);
  const what = id === "title" ? "Title cards have changes"
    : `${id.startsWith("pet:") ? "Pet" : "Theme"}: ${name} has changes`;
  return { kind: "item", key: id, what, open: itemRoute(id) };
}

export function changesModel({ baseline, changes, known, names, status }: ChangesInput): ChangesModel {
  const rows: ChangeRow[] = [
    ...changes.map((c): ChangeRow => ({ kind: "tea", key: c.key, what: c.what, from: c.from, to: c.to, undo: c.undo })),
    ...(baseline?.changedItems ?? []).map((id) => itemRow(id, names)),
  ];
  const installed = baseline?.from === "installed";
  // An official release of another version: what it holds is not known here.
  const unknown = installed && !baseline.contentKnown;
  const sourceNote = unknown
    ? `Compared with the original teas of this app; your gadget has firmware ${baseline.version}.`
    : baseline?.sourceChanged ? "The app's firmware is newer than your last install." : null;
  const nothingToInstall = known && installed && rows.length === 0 && !baseline.sourceChanged;
  const working = WORKING[status];
  const count = rows.length === 0 ? null : rows.length === 1 ? "1 change" : `${rows.length} changes`;
  const model = { rows, sourceNote, nothingToInstall, empty: null, badge: working ? "In progress" : count };
  if (working) return { ...model, title: working };
  if (rows.length > 0) return { ...model, title: unknown ? "Changes from the original teas" : "Not on your gadget yet" };
  if (!baseline || !known) return { ...model, title: "Changes", badge: null, empty: "Looking for changes…" };
  if (unknown) return { ...model, title: "Changes", empty: "Your teas are the same as the original teas of this app." };
  return installed
    ? { ...model, title: "No changes since your last install", empty: "Nothing has changed since the last install from this app." }
    : { ...model, title: "Nothing changed yet", empty: "These are the original teas. Change a steep below and it will show up here." };
}
