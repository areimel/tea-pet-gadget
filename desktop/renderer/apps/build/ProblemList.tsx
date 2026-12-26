import { Button } from "../../components/common/Button";
import { SECTION_NAMES, type SectionId } from "../../content/itemRoute";
import type { ProblemGroup } from "./buildViewModel";

export function ProblemList({ groups, onOpen }: { groups: ProblemGroup[]; onOpen(section: SectionId, recordId: string | null): void }) {
  if (!groups.length) return null;
  return (
    <div className="build-problems" role="alert">
      <p className="build-headline">Fix these before building</p>
      {groups.map((g) => (
        <div key={g.key} className="build-problem">
          <strong>{g.title}</strong>
          <ul>{g.lines.map((l, i) => <li key={`${i} ${l}`}>{l}</li>)}</ul>
          {g.section && (
            <div className="btn-row">
              <Button variant="quiet" onClick={() => onOpen(g.section!, g.recordId)}>
                Open {SECTION_NAMES[g.section]}<span className="visually-hidden"> to fix {g.title}</span>
              </Button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
