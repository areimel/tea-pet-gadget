import { Button } from "../../components/common/Button";
import { Notice } from "../../components/common/Notice";
import { SECTION_NAMES, type SectionId } from "../../content/itemRoute";
import type { ProblemGroup } from "./buildViewModel";

export function ProblemList({ groups, onOpen }: { groups: ProblemGroup[]; onOpen(section: SectionId, recordId: string | null): void }) {
  if (!groups.length) return null;
  return (
    // Paper, so that the sand buttons show on it.
    <Notice tone="danger" title="Fix these before building" role="alert" className="bg-paper">
      <div className="flex flex-col gap-3">
        {groups.map((g) => (
          <div key={g.key} className="flex flex-col items-start gap-1.5">
            <strong className="font-extrabold">{g.title}</strong>
            <ul className="m-0 list-disc pl-5">{g.lines.map((l, i) => <li key={`${i} ${l}`}>{l}</li>)}</ul>
            {g.section && (
              <Button variant="quiet" onClick={() => onOpen(g.section!, g.recordId)}>
                Open {SECTION_NAMES[g.section]}<span className="visually-hidden"> to fix {g.title}</span>
              </Button>
            )}
          </div>
        ))}
      </div>
    </Notice>
  );
}
