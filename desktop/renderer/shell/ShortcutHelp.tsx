import { useMemo } from "react";
import type { CommandSpec } from "../../shared/commands";
import { Button } from "../components/common/Button";
import { Dialog } from "../components/common/Dialog";
import { Kbd } from "../components/common/Kbd";
import { helpGroups } from "./commandTable";

/** Every command that has a key, generated from the same table as the menu and the palette. */
export function ShortcutHelp({ commands, onClose }: { commands: readonly CommandSpec[]; onClose(): void }) {
  const groups = useMemo(() => helpGroups(commands), [commands]);
  return (
    <Dialog title="Keyboard shortcuts" size="lg" onClose={onClose} footer={<Button variant="quiet" onClick={onClose}>Close</Button>}>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-6">
        {groups.map((g) => (
          <section key={g.name}>
            <h3 className="border-b-[3px] border-sand pb-1 text-xl">{g.name}</h3>
            <ul className="m-0 list-none p-0">
              {g.rows.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-1 text-md font-semibold">
                  <span>{r.label}</span>
                  <span className="inline-flex gap-1">{r.keys.map((k) => <Kbd key={k} k={k} />)}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Dialog>
  );
}
