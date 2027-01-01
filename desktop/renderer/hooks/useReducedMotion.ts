import { useSyncExternalStore } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

function watch(changed: () => void): () => void {
  const query = window.matchMedia(QUERY);
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
}

/** True while the system asks for less motion: pictures that only move for show stand still. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(watch, () => window.matchMedia(QUERY).matches);
}
