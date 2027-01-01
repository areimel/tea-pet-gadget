import { Card, CardContent, CardHeader, CardTitle } from "../../components/common/Card";
import { FieldError } from "../../components/common/Field";
import { useFieldError, YamlNumberField, YamlSwitch, type ContentDocApi } from "../../content";
import { AnimationPlayer } from "./AnimationPlayer";
import { FrameStrip } from "./FrameStrip";
import { moveFrame, removeFrame } from "../../../shared/edits/petsEdits";
import type { Animation } from "../../../shared/edits/pets";
import type { SheetGridSize } from "./sheetGrid";
import type { LoadedImage } from "./useLoadedImage";

interface Props { doc: ContentDocApi; animation: Animation; sheet: LoadedImage | null; grid: SheetGridSize | null; scale: unknown }

/** The chosen animation: playing, speed, repeat and its frames. */
export function AnimationDetails({ doc, animation, sheet, grid, scale }: Props) {
  const { name } = animation;
  // The checker's messages about the animation as a whole (its name) and its frames.
  const whole = useFieldError(["animations", name]);
  const framesError = useFieldError(["animations", name, "frames"]);
  return (
    <Card as="section" aria-label={`Animation ${name}`}>
      <CardHeader start={<CardTitle>{name}</CardTitle>} />
      <CardContent className="flex flex-col gap-3">
        {whole && <FieldError id="pets-anim-error">{whole}</FieldError>}
        <AnimationPlayer animation={animation} sheet={sheet} grid={grid} scale={scale} />
        <div className="form-grid">
          <YamlNumberField doc={doc} path={["animations", name, "fps"]} label="Frames per second" step={1} />
          <YamlSwitch doc={doc} path={["animations", name, "loop"]} label="Repeat" optional
            hint="Off: it plays once and stays on the last frame." />
        </div>
        <FrameStrip frames={animation.frames} sheet={sheet} grid={grid}
          onMove={(from, to) => doc.edit((t) => moveFrame(t, name, from, to))}
          onRemove={(index) => doc.edit((t) => removeFrame(t, name, index))} />
        {framesError && <FieldError id="pets-frames-error">{framesError}</FieldError>}
      </CardContent>
    </Card>
  );
}
