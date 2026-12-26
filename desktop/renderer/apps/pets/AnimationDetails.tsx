import { Field, FieldError } from "../../components/common/Field";
import { Switch } from "../../components/common/Switch";
import { useFieldError, YamlNumberField, type ContentDocApi } from "../../content";
import { AnimationPlayer } from "./AnimationPlayer";
import { FrameStrip } from "./FrameStrip";
import { moveFrame, removeFrame, setLoop } from "./petsEdits";
import type { Animation } from "./petsModel";
import type { SheetGridSize } from "./sheetGrid";
import type { LoadedImage } from "./useLoadedImage";

interface Props { doc: ContentDocApi; animation: Animation; sheet: LoadedImage | null; grid: SheetGridSize | null; scale: unknown }

/** The chosen animation: playing, speed, repeat and its frames. */
export function AnimationDetails({ doc, animation, sheet, grid, scale }: Props) {
  const { name } = animation;
  // The checker's messages about the animation as a whole (its name), its frames and its repeat.
  const whole = useFieldError(["animations", name]);
  const framesError = useFieldError(["animations", name, "frames"]);
  const loopError = useFieldError(["animations", name, "loop"]);
  return (
    <section className="pets-details" aria-label={`Animation ${name}`}>
      <h4>{name}</h4>
      {whole && <FieldError id="pets-anim-error">{whole}</FieldError>}
      <AnimationPlayer animation={animation} sheet={sheet} grid={grid} scale={scale} />
      <div className="form-grid">
        <YamlNumberField doc={doc} path={["animations", name, "fps"]} label="Frames per second" />
        <div className="bound-field">
          <Field label="Repeat" hint="Off: it plays once and stays on the last frame.">
            <Switch label="Repeat" checked={animation.loop} onChange={(on) => doc.edit((t) => setLoop(t, name, on))} />
          </Field>
          {loopError && <FieldError id="pets-loop-error">{loopError}</FieldError>}
        </div>
      </div>
      <FrameStrip frames={animation.frames} sheet={sheet} grid={grid}
        onMove={(from, to) => doc.edit((t) => moveFrame(t, name, from, to))}
        onRemove={(index) => doc.edit((t) => removeFrame(t, name, index))} />
      {framesError && <FieldError id="pets-frames-error">{framesError}</FieldError>}
    </section>
  );
}
