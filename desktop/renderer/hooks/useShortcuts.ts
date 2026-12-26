import { useEffect } from "react";
import { useLatest } from "./useLatest";
import { parseKey, type CommandSpec } from "../../shared/commands";
import { IS_MAC } from "../utils/platform";

/** Resolves a keydown to a command id among `commands` (their `keys` only), or undefined. */
export function commandForKey(commands: readonly CommandSpec[], e: Pick<KeyboardEvent, "key" | "shiftKey">): string | undefined {
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  // "?" (and other shifted symbols) match regardless of the shift flag.
  const symbol = k.length === 1 && k.toLowerCase() === k.toUpperCase();
  for (const c of commands) {
    for (const key of c.keys ?? []) {
      const shift = key.startsWith("Shift+") && key.length > 6;
      const base = shift ? key.slice(6) : key;
      const norm = base.length === 1 ? base.toLowerCase() : base;
      if (norm === k && (symbol || shift === e.shiftKey)) return c.id;
    }
  }
  return undefined;
}

/** The part of an element the two checks below look at; a real `HTMLElement` fits. */
export interface KeyTarget { tagName?: string; type?: string; isContentEditable?: boolean; closest(selector: string): unknown }

// A focused control owns Space and Enter: they activate it, so they must not also run a command.
const ACTIVATABLE = 'button, a[href], summary, [role="button"], [role="radio"], [role="switch"], [role="checkbox"], [role="tab"], [role="menuitem"], [role="option"], [role="slider"]';

/** True when a keydown belongs to what has focus (typing, a modifier chord, or a control's activation key) and no command may take it. */
export function ignoresKey(e: Pick<KeyboardEvent, "key" | "metaKey" | "ctrlKey" | "altKey">, t: KeyTarget | null): boolean {
  if (e.metaKey || e.ctrlKey || e.altKey) return true;
  const tag = t?.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || t?.isContentEditable) return true;
  return (e.key === " " || e.key === "Enter") && !!t?.closest(ACTIVATABLE);
}

// Inputs that hold no text, so they have no undo of their own.
const NOT_TEXT = new Set(["button", "checkbox", "color", "file", "radio", "range", "reset", "submit"]);

/** True when what has focus edits text. */
export function isTextField(t: KeyTarget | null): boolean {
  if (t?.isContentEditable || t?.tagName === "TEXTAREA") return true;
  return t?.tagName === "INPUT" && !NOT_TEXT.has(t.type ?? "text");
}

type Chord = Pick<KeyboardEvent, "key" | "shiftKey" | "ctrlKey" | "metaKey" | "altKey">;

/** The `outsideTextFields` command whose accelerator this keydown is, or undefined. */
export function commandForChord(commands: readonly CommandSpec[], e: Chord, mac: boolean): string | undefined {
  if (!(mac ? e.metaKey : e.ctrlKey) || e.altKey) return undefined;
  return commands.find((c) => {
    if (!c.outsideTextFields || !c.accelerator) return false;
    const { mods, key } = parseKey(c.accelerator);
    return key.toLowerCase() === e.key.toLowerCase() && mods.includes("Shift") === e.shiftKey;
  })?.id;
}

/**
 * Keyboard dispatcher for plain-key commands, and for `outsideTextFields` chords. A command without a handler is a no-op and the key is left
 * alone. `enabled` lets the caller suspend all shortcuts (e.g. while a dialog owns the keyboard).
 */
export function useShortcuts(commands: readonly CommandSpec[], handlers: Record<string, () => void>, enabled: boolean): void {
  const cmds = useLatest(commands);
  const hs = useLatest(handlers);
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const chord = isTextField(target) ? undefined : commandForChord(cmds.current, e, IS_MAC);
      if (!chord && ignoresKey(e, target)) return;
      const id = chord ?? commandForKey(cmds.current, e);
      const h = id ? hs.current[id] : undefined;
      if (!h) return;
      e.preventDefault();
      h();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled, cmds, hs]);
}
