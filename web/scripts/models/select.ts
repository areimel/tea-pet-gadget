// Choose which components to keep and name them by the config's rules. Pure.
import type { Component } from "./components.ts";
import type { ModelConfig, Part } from "./config.ts";

const AXES = ["x", "y", "z"] as const;

export function keepComponents(all: Component[], keep: ModelConfig["keep"]): Component[] {
  return all.filter((c) =>
    AXES.every((a, i) => {
      const r = keep[a];
      return !r || (c.min[i] >= r[0] && c.max[i] <= r[1]);
    }),
  );
}

function distance(c: Component, near: Record<string, number | undefined>): number {
  return Math.hypot(...AXES.map((a, i) => (near[a] === undefined ? 0 : (c.min[i] + c.max[i]) / 2 - near[a]!)));
}

export interface NamedPart { part: Part; component: Component }

/** Match each part to one component; every kept component must be used exactly once. */
export function assignParts(kept: Component[], parts: Part[]): NamedPart[] {
  const free = new Set(kept);
  const out: NamedPart[] = [];
  // "largest" parts first so a "near" rule cannot steal the body.
  const order = [...parts].sort((a, b) => Number(b.pick === "largest") - Number(a.pick === "largest"));
  for (const part of order) {
    if (free.size === 0) throw new Error(`parts: "${part.name}" has no component left to pick`);
    const list = [...free];
    const best = part.pick === "largest"
      ? list.reduce((a, b) => (b.triangles > a.triangles ? b : a))
      : list.reduce((a, b) => (distance(b, (part.pick as { near: Record<string, number> }).near) < distance(a, (part.pick as { near: Record<string, number> }).near) ? b : a));
    free.delete(best);
    out.push({ part, component: best });
  }
  if (free.size > 0) throw new Error(`parts: ${free.size} kept component(s) are not named by any part; narrow "keep" or add parts`);
  return parts.map((p) => out.find((o) => o.part === p)!);
}
