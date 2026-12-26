import { fail, isObj, num, point, str, type Obj } from "./parse-values";
import type { ElementSpec, TextStyleSpec } from "./types";

export interface ElementContext {
  file: string;
  /** Scale of a pet element that names none. */
  petScale: number;
  style: (name: unknown, where: string) => TextStyleSpec;
}

const ALIGNS = ["left", "center", "right"] as const;

function textElement(el: Obj, where: string, c: ElementContext): ElementSpec {
  const align = ALIGNS.find((a) => a === (el["align"] ?? "left")) ?? fail(c.file, `${where}.align`);
  const literal = typeof el["text"] === "string" ? el["text"] : null;
  return {
    type: "text",
    at: point(el["at"], `${where}.at`, c.file),
    align,
    style: c.style(el["style"], where),
    text: literal,
    bind: literal === null ? str(el["bind"], `${where}.bind`, c.file) : null,
    chars: literal?.length ?? num(el["chars"], `${where}.chars`, c.file),
  };
}

export function parseElement(el: unknown, where: string, c: ElementContext): ElementSpec {
  if (!isObj(el)) fail(c.file, `${where}: not an element`);
  if (el["type"] === "text") return textElement(el, where, c);
  const at = point(el["at"], `${where}.at`, c.file);
  const s = (key: string) => str(el[key], `${where}.${key}`, c.file);
  const scale = (fallback: number) => num(el["scale"] ?? fallback, `${where}.scale`, c.file);
  switch (el["type"]) {
    case "pet":
      return { type: "pet", at, scale: scale(c.petScale) };
    case "sprite":
      return { type: "sprite", at, sprite: s("sprite"), scale: scale(1) };
    case "button":
      return {
        type: "button",
        at,
        size: point(el["size"], `${where}.size`, c.file),
        label: s("label"),
        style: c.style(el["style"], where),
        sprite: s("sprite"),
        focusSprite: s("focus_sprite"),
        action: s("action"),
      };
    case "qr":
      return { type: "qr", at, size: num(el["size"], `${where}.size`, c.file), bind: s("bind") };
    default:
      return fail(c.file, `${where}.type: unknown element type ${String(el["type"])}`);
  }
}
