/** Choose a tea, change its steep times and water, and try a steep on the virtual gadget. */
import { useState } from "react";
import { Button } from "../components/common/Button";
import { FieldError } from "../components/common/Field";
import { Hint } from "../components/common/Hint";
import { Icon } from "../components/common/Icon";
import { Notice } from "../components/common/Notice";
import { SectionCard } from "../components/common/SectionCard";
import { SteepBars } from "../components/common/SteepBars";
import { Stepper } from "../components/common/Stepper";
import { steepBar, steepNumber, steepStored, steepText } from "../apps/teas/steepModel";
import { shownNumber, type Draft } from "../content/values";
import { useShell } from "../shell/ShellContext";
import { teaTitle, tempLabel, type Tea } from "../../shared/edits/teas";
import { typedNumber, writeValue } from "../../shared/edits/values";
import { formatKeyPath, type KeyPath } from "../../shared/yaml";
import type { HomeTeas } from "./useHomeTeas";

const TILE = "press flex h-[52px] min-w-0 items-center gap-2.5 border-0 bg-transparent px-2.5 text-left "
  + "shadow-[inset_0_0_0_2px_var(--color-sand)] hover:bg-tile-hover "
  + "aria-pressed:bg-amber-selected aria-pressed:shadow-[inset_0_0_0_3px_var(--color-bark)]";

function Tiles({ teas, selected, onSelect }: { teas: readonly Tea[]; selected: number; onSelect(i: number): void }) {
  return (
    <div role="group" aria-label="Choose a tea" className="grid grid-cols-[repeat(auto-fit,minmax(min(140px,100%),1fr))] gap-2">
      {teas.map((tea, i) => (
        <button key={i} type="button" className={TILE} aria-pressed={i === selected} title={teaTitle(tea)} onClick={() => onSelect(i)}>
          <Icon name="cup" size={24} />
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="truncate font-extrabold">{teaTitle(tea)}</span>
            <span className="text-sm font-semibold">{tempLabel(tea.temp)}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

/** One number of the file in a Stepper: what was typed stays in the box while the file holds what it stored. */
function BoundStepper({ home, path, value, label, suffix, less, more, error, shown, stored, parse }: {
  home: HomeTeas; path: KeyPath; value: unknown; label: string; suffix?: string; less: string; more: string; error?: string;
  shown(draft: Draft | null, value: unknown): string; stored(typed: string): unknown; parse?(text: string): number | null;
}) {
  const [draft, setDraft] = useState<Draft | null>(null);
  return (
    <div onBlur={() => setDraft(null)}>
      <Stepper label={label} value={shown(draft, value)} step={5} suffix={suffix} error={error}
        parse={parse} format={parse ? steepText : undefined} decreaseLabel={less} increaseLabel={more}
        onChange={(typed) => {
          const next = stored(typed);
          home.edit((t) => writeValue(t, path, next), formatKeyPath(path));
          setDraft({ typed, stored: next });
        }} />
    </div>
  );
}

const steepShown = (draft: Draft | null, value: unknown): string =>
  draft && Object.is(draft.stored, value) ? draft.typed : steepText(value);

function TeaFields({ home, tea, onTry }: { home: HomeTeas; tea: Tea; onTry(steep: number): void }) {
  const i = home.selected;
  const at = home.steep;
  const steeps = tea.steeps ?? [];
  const listPath = ["teas", i, "steeps"];
  const tempPath = ["teas", i, "temp_c"];
  const steepPaths = steeps.map((_, s) => [...listPath, s]);
  const { fieldError, banner } = home.check([tempPath, listPath, ...steepPaths]);
  const listError = fieldError(listPath);
  return (
    <>
      {steeps.length > 0 && (
        <SteepBars steeps={steeps.map((v, s) => steepBar(v, !!fieldError(steepPaths[s]!)))} selected={at} onSelect={home.selectSteep} />
      )}
      {!tea.steeps && <Hint>This tea has no list of steep times yet. Open Teas to add one.</Hint>}
      {listError && <FieldError id="home-steeps-error">{listError}</FieldError>}
      <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
        {steeps.length > 0 && (
          <BoundStepper key={`${i}.${at}`} home={home} path={steepPaths[at]!} value={steeps[at]} label={`Steep ${at + 1}`}
            less="5 seconds less" more="5 seconds more" error={fieldError(steepPaths[at]!)}
            shown={steepShown} stored={steepStored} parse={steepNumber} />
        )}
        {tea.readable && (
          <BoundStepper key={i} home={home} path={tempPath} value={tea.temp} label="Water" suffix="°C"
            less="5 degrees cooler" more="5 degrees hotter" error={fieldError(tempPath)}
            shown={shownNumber} stored={typedNumber} />
        )}
        <Button variant="dark" size="md" className="ml-auto" disabled={steeps.length === 0} onClick={() => onTry(at)}>
          Try this steep
        </Button>
      </div>
      {banner.length > 0 && (
        <Notice tone="danger" title="Problems in your teas">
          <ul className="m-0 list-disc pl-5">{banner.map((line, n) => <li key={n}>{line.text}</li>)}</ul>
        </Notice>
      )}
    </>
  );
}

export function TeasCard({ home, onTry }: { home: HomeTeas; onTry(steepIndex: number): void }) {
  const { navigate } = useShell();
  const tea = home.teas?.[home.selected];
  const body = () => {
    if (!home.loaded) return <Hint>Opening your teas…</Hint>;
    if (!home.teas) return <Hint>The list of teas can't be read. Open Teas to fix it.</Hint>;
    if (!tea) return <Hint>No teas yet. Add one to get started.</Hint>;
    return (
      <>
        <Tiles teas={home.teas} selected={home.selected} onSelect={home.select} />
        {tea.readable ? <TeaFields home={home} tea={tea} onTry={onTry} />
          : <Hint>This entry in the file is not set up as a tea. Open Teas to replace it.</Hint>}
      </>
    );
  };
  return (
    <SectionCard title="Teas"
      aside={<Button variant="quiet" icon="plus" onClick={() => navigate({ type: "open", appId: "teas" })}>Add a tea</Button>}
      footer={<>
        <Button variant="quiet" size="md" icon="save" onClick={home.saveNow}>Save</Button>
        <Hint role="status">{home.loaded ? home.saveWords : ""}</Hint>
      </>}>
      <div className="flex min-w-0 flex-col gap-3.5">{body()}</div>
    </SectionCard>
  );
}
