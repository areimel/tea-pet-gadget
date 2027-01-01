import { useEffect, useMemo, useRef } from "react";
import { useShell, useTitleInfo } from "../../shell/ShellContext";
import "../../settings/settings.css";
import { ENTRIES } from "./catalogue";
import { IndexRail } from "./IndexRail";
import { PlateHeader } from "./PlateHeader";
import { Sheet } from "./Sheet";
import { anchorId } from "./styleguideModel";
import { useScrollSpy } from "./useScrollSpy";
import "./styleguide.css";
import "./styleguide-sheet.css";

/** Dev-only parts catalogue: plate header, index rail and one sheet per entry. */
export default function StyleguideApp() {
  const { route } = useShell();
  const scroller = useRef<HTMLDivElement>(null);
  const ids = useMemo(() => ENTRIES.map((e) => e.id), []);
  const [active, setActive] = useScrollSpy(scroller, ids);

  useTitleInfo({ count: `${ENTRIES.length} sheets` });

  const target = route.view === "app" ? route.recordId : null;
  useEffect(() => {
    if (target) document.getElementById(anchorId(target))?.scrollIntoView({ block: "start" });
  }, [target]);

  return (
    <div className="app-root styleguide tufts">
      <div className="styleguide-scroll" ref={scroller}>
        <PlateHeader entries={ENTRIES} />
        <div className="styleguide-body">
          <IndexRail entries={ENTRIES} active={active} onPick={setActive} />
          <main className="styleguide-main">
            {ENTRIES.map((e, i) => <Sheet key={e.id} entry={e} index={i} />)}
          </main>
        </div>
      </div>
    </div>
  );
}
