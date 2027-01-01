/** The teas in order, with the actions on the selected one. */
import { useEffect, useRef, type KeyboardEvent } from "react";
import { Button } from "../../components/common/Button";
import { FieldError } from "../../components/common/Field";
import { Hint } from "../../components/common/Hint";
import { IconButton } from "../../components/common/IconButton";
import { List, ListRow } from "../../components/common/List";
import { SectionCard } from "../../components/common/SectionCard";
import { useFieldError } from "../../content";
import { teaSummary, teaTitle, type Tea } from "../../../shared/edits/teas";

interface Props {
  teas: Tea[];
  selected: number;
  onSelect(index: number): void;
  onAdd(): void;
  onDuplicate(): void;
  onDelete(): void;
  onMove(to: number): void;
}

/** Claims `teas[i]`, so a problem with a tea that is not open is shown on its row. */
function TeaRow({ tea, index, selected, onSelect }: { tea: Tea; index: number; selected: boolean; onSelect(): void }) {
  const error = useFieldError(["teas", index]);
  return (
    <ListRow selected={selected} onSelect={onSelect} title={teaTitle(tea)}
      secondary={error ? <span className="field-error block text-sm font-bold whitespace-pre-line wrap-anywhere text-danger">{error}</span> : teaSummary(tea)} />
  );
}

export function TeaList(p: Props) {
  const error = useFieldError(["teas"]);
  const box = useRef<HTMLDivElement>(null);
  const follow = useRef(false);
  const up = p.selected > 0;
  const down = p.selected < p.teas.length - 1;
  const move = (step: -1 | 1) => {
    if (step < 0 ? !up : !down) return;
    p.onMove(p.selected + step);
  };
  // After a keyboard move, focus goes with the tea.
  useEffect(() => {
    if (!follow.current) return;
    follow.current = false;
    box.current?.querySelector<HTMLElement>("[aria-current]")?.focus();
  }, [p.selected]);
  const onKeyDown = (e: KeyboardEvent) => {
    if (!e.altKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
    e.preventDefault();
    follow.current = true;
    move(e.key === "ArrowUp" ? -1 : 1);
  };
  return (
    <SectionCard title="Teas">
      <div className="teas-list grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3" ref={box}>
        <div className="flex flex-wrap items-center gap-1 p-1">
          <Button icon="plus" className="mr-auto" onClick={p.onAdd}>Add</Button>
          <IconButton icon="chevronUp" label="Move up (Alt+Up)" disabled={!up} onClick={() => move(-1)} />
          <IconButton icon="chevronDown" label="Move down (Alt+Down)" disabled={!down} onClick={() => move(1)} />
          <IconButton icon="copy" label="Duplicate" onClick={p.onDuplicate} />
          <IconButton icon="trash" label="Delete" onClick={p.onDelete} />
        </div>
        {error && <FieldError id="teas-list-error">{error}</FieldError>}
        <div onKeyDown={onKeyDown}>
          <List label="Teas in the order the device shows them">
            {p.teas.map((tea, i) => (
              <TeaRow key={i} tea={tea} index={i} selected={i === p.selected} onSelect={() => p.onSelect(i)} />
            ))}
          </List>
        </div>
        <Hint>
          The device remembers your chosen tea by its place in this list. After you move, copy or delete teas,
          it may show a different tea as chosen until you pick one again.
        </Hint>
      </div>
    </SectionCard>
  );
}
