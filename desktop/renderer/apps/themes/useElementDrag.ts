/**
 * Dragging in the preview. The drag stays local (the preview draws it) and is written once on release:
 * one undo step however long the drag, and no YAML editing per pointer move.
 */
import { useRef, useState } from "react";
import type { ContentDocApi } from "../../content";
import type { PreviewPointer } from "../../preview";
import { moveElement } from "../../../shared/edits/elements";
import { dragTo, hasMoved, startDrag, type Drag } from "./dragModel";

export function useElementDrag(doc: ContentDocApi, screen: string, onSelect: (index: number | null) => void) {
  const held = useRef<Drag | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);

  const set = (next: Drag | null) => {
    held.current = next;
    setDrag(next);
  };

  const onPointer = (e: PreviewPointer) => {
    const current = held.current;
    if (e.type === "down") {
      onSelect(e.elementIndex);
      set(e.elementIndex === null ? null : startDrag(doc.value, screen, e.elementIndex, e.x, e.y));
    } else if (e.type === "move") {
      if (current) set(dragTo(current, e.x, e.y));
      else setHovered(e.elementIndex);
    } else if (e.type === "up") {
      if (current && current.screen === screen) {
        const last = dragTo(current, e.x, e.y);
        if (hasMoved(last)) doc.edit((text) => moveElement(text, last.screen, last.index, last.at));
      }
      set(null);
    } else {
      setHovered(null);
      if (e.type === "cancel") set(null);
    }
  };

  return { drag: drag && drag.screen === screen ? drag : null, hovered, onPointer, cancel: () => set(null) };
}
