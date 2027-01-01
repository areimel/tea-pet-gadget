/** The drawn gadget: its round screen as the firmware would show it, the keys A and B, and the moments. */
import { CANVAS_SIZE } from "@tea-pet/screen/types";
import { useSyncExternalStore } from "react";
import { Button } from "../components/common/Button";
import { Hint } from "../components/common/Hint";
import { Notice } from "../components/common/Notice";
import { Spinner } from "../components/common/Spinner";
import { useContract } from "../content";
import { ScreenPreview, type ContentArtProps } from "../preview";
import { cn } from "../utils/cn";
import { dimShade, JUMP_PROBLEMS, keyLabels, momentStrip, NOT_SIMULATED } from "./gadgetStrip";
import type { VirtualGadgetApi } from "./useVirtualGadget";

const REDUCED = "(prefers-reduced-motion: reduce)";
function watchMotion(changed: () => void): () => void {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
}

/** Until the tools have told the contract's circle: the whole canvas, which is round on the device. */
const WHOLE = { center: CANVAS_SIZE / 2, radius: CANVAS_SIZE / 2 };

// A key peeks out behind the body; the strip above it widens what can be clicked.
const KEY = "absolute top-[246px] left-[226px] h-8 w-[72px] touch-none cursor-pointer border-0 p-0 hover:brightness-110 "
  + "before:absolute before:inset-x-0 before:-top-3 before:h-3 before:content-['']";
const KEY_A = "bg-key-a shadow-[inset_0_6px_0_var(--color-key-a-light)] [transform:rotate(-45deg)_translateY(-264px)] "
  + "active:[transform:rotate(-45deg)_translateY(-259px)]";
const KEY_B = "bg-key-b shadow-[inset_0_6px_0_var(--color-key-b-light)] [transform:rotate(45deg)_translateY(-264px)] "
  + "active:[transform:rotate(45deg)_translateY(-259px)]";

interface Props {
  gadget: VirtualGadgetApi;
  art: ContentArtProps | null;
  artProblem: string | null;
  /** Given when no tea can run: the way to the Teas section. */
  onOpenTeas?(): void;
}

export function VirtualGadget({ gadget, art, artProblem, onOpenTeas }: Props) {
  const { contract } = useContract();
  const still = useSyncExternalStore(watchMotion, () => window.matchMedia(REDUCED).matches);
  const { view, problem } = gadget;
  const headline = view?.headline ?? "Your gadget has no tea to show";
  const labels = keyLabels(view?.hints ?? null);
  const { brightness, dimBrightness } = __PROJECT__.timing;

  return (
    <section aria-label="Virtual gadget" className="@container flex min-w-0 flex-[1_1_540px] flex-col items-center gap-[22px]">
      <div className="flex flex-col items-center gap-1.5 text-center">
        <h1 className="text-4xl wrap-anywhere">{headline}</h1>
        <p className="font-semibold">A virtual Tea Pet Gadget. Its A and B buttons work.</p>
      </div>

      <div className="relative h-[532px] w-[524px] flex-none [zoom:0.6] @min-[420px]:[zoom:0.8] @min-[524px]:[zoom:1]">
        <button type="button" className={cn(KEY, KEY_A)} aria-label={labels.a} title={labels.a} {...gadget.keyA} />
        <button type="button" className={cn(KEY, KEY_B)} aria-label={labels.b} title={labels.b} {...gadget.keyB} />
        <div className="relative">
          {view && art ? (
            <ScreenPreview {...art} screen={view.screen} slots={view.slots} hints={view.hints} petState={view.petState}
              circle={contract?.circle ?? WHOLE} bezel scale={2} still={still} label={`Gadget screen: ${headline}`} />
          ) : (
            <div className="grid size-[524px] place-items-center rounded-full bg-gadget-body shadow-[inset_0_0_0_6px_var(--color-gadget-rim),0_8px_0_var(--color-gadget-rim)]">
              {view && !artProblem && <Spinner label="Drawing the screen" />}
            </div>
          )}
          {view?.dimmed && art && (
            // The preview's body is 28px wide around its 468px screen.
            <div aria-hidden="true" className="pointer-events-none absolute top-7 left-7 size-[468px] rounded-full bg-dusk"
              style={{ opacity: dimShade(brightness, dimBrightness) }} />
          )}
        </div>
        {/* Seen only when the keyboard reaches it; a pointer holds B itself. */}
        <button type="button" onClick={gadget.holdB}
          className="visually-hidden focus-visible:top-0 focus-visible:right-0 focus-visible:m-0 focus-visible:h-control-sm focus-visible:w-auto focus-visible:bg-sand focus-visible:px-3 focus-visible:font-bold focus-visible:[clip-path:none]">
          {labels.hold}
        </button>
      </div>

      <div role="group" aria-label="Show a moment" className="px-border m-[3px] flex flex-wrap justify-center gap-1 bg-band p-1">
        {momentStrip(view?.moment ?? null, gadget.canShow).map((m) => (
          <button key={m.moment} type="button" aria-pressed={m.pressed} disabled={m.disabled} title={m.title}
            onClick={() => gadget.show(m.moment)}
            className="press h-control-sm border-0 bg-transparent px-3 text-md font-bold whitespace-nowrap aria-pressed:bg-bark aria-pressed:text-cream">
            {m.label}
          </button>
        ))}
      </div>

      {onOpenTeas && (
        <Notice action={<Button variant="quiet" onClick={onOpenTeas}>Open Teas</Button>}>
          There is no finished tea to run. Add one or fix it in Teas.
        </Notice>
      )}
      {!art && artProblem && <Notice tone="danger" title="The screen can't be drawn">{artProblem}</Notice>}
      {view?.ringing && <Hint tone="onGround" role="status">The gadget would play its jingle and buzz now.</Hint>}
      {view?.notSimulated && <Notice role="status">{NOT_SIMULATED[view.notSimulated]}</Notice>}
      {problem && <Notice role="status">{JUMP_PROBLEMS[problem]}</Notice>}
    </section>
  );
}
