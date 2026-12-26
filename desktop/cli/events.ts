// The engine's events inside the command line: host().emit sends them here, a command listens with ctx.onEvent.
import type { EventChannel, PayloadOf } from "../shared/ipc";

type Listener = (payload: unknown) => void;
const listeners = new Map<string, Set<Listener>>();

/** Returns the function that stops listening. */
export function onEvent<E extends EventChannel>(event: E, fn: (payload: PayloadOf<E>) => void): () => void {
  const set = listeners.get(event) ?? new Set<Listener>();
  listeners.set(event, set);
  const listener = fn as Listener;
  set.add(listener);
  return () => { set.delete(listener); };
}

export function emitEvent(event: EventChannel, payload?: unknown): void {
  for (const fn of listeners.get(event) ?? []) {
    try { fn(payload); } catch { /* a printer that fails must not fail the work it watches */ }
  }
}
