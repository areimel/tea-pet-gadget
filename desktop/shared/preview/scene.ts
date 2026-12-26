/** Keeping the last good scene while a file is half edited, and telling when the renderer must be remade. */
import type { RenderSpec } from "@tea-pet/screen/types";
import { errorMessage } from "../errorMessage";

export interface LastGood<T> { value: T | null; problem: string | null }

export function lastGood<T>(previous: T | null, build: () => T): LastGood<T> {
  try {
    return { value: build(), problem: null };
  } catch (e) {
    return { value: previous, problem: errorMessage(e) };
  }
}

/** Changes when the renderer must be made anew. Elements and background are reread on every draw. */
export function structureKey(spec: RenderSpec): string {
  const { elements: _elements, background: _background, ...rest } = spec;
  return JSON.stringify(rest);
}
