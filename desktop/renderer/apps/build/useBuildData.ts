import { useCallback, useEffect, useRef, useState } from "react";
import type { BuildState } from "../../../shared/ipc/build";
import type { ToolchainState } from "../../../shared/ipc/toolchain";
import { useAppEvent } from "../../hooks/useAppEvent";
import { errorMessage } from "../../utils/errorMessage";
import { appendLines } from "./logModel";

export interface Loaded<T> { value: T | null; error: string | null; reload(): void }

/**
 * Fetches on mount; `push` takes the pushed updates. A push that arrives before the fetch answers wins,
 * because it is at least as new.
 */
function useFetched<T>(fetch: () => Promise<T>): Loaded<T> & { push(value: T): void } {
  const [value, setValue] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const pushes = useRef(0);
  const push = useCallback((v: T) => { pushes.current++; setValue(v); setError(null); }, []);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    let alive = true;
    const before = pushes.current;
    setError(null);
    fetch().then(
      (v) => { if (alive && pushes.current === before) setValue(v); },
      (e: unknown) => { if (alive && pushes.current === before) setError(errorMessage(e)); },
    );
    return () => { alive = false; };
  }, [fetch, attempt]);

  return { value, error, reload, push };
}

const fetchTools = (): Promise<ToolchainState> => window.app.invoke("toolchain:state");
const fetchBuild = (): Promise<BuildState> => window.app.invoke("build:state");

export function useToolchain(): Loaded<ToolchainState> {
  const tools = useFetched(fetchTools);
  useAppEvent("toolchain:changed", tools.push);
  return tools;
}

export function useBuild(): Loaded<BuildState> & { lines: string[] } {
  const build = useFetched(fetchBuild);
  const [lines, setLines] = useState<string[]>([]);
  // Lines pushed before `build:log` answers are already in its answer.
  const logLoaded = useRef(false);
  const startedAt = useRef<number | null | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    logLoaded.current = false;
    window.app.invoke("build:log").then(
      (all) => { if (alive) { logLoaded.current = true; setLines(appendLines([], all)); } },
      (e: unknown) => { if (alive) { logLoaded.current = true; console.warn("build:log failed:", e); } },
    );
    return () => { alive = false; };
  }, []);

  if (startedAt.current === undefined && build.value) startedAt.current = build.value.startedAt;

  useAppEvent("build:changed", (s) => {
    // A new build starts with an empty log.
    if (startedAt.current !== undefined && s.startedAt !== null && s.startedAt !== startedAt.current) setLines([]);
    startedAt.current = s.startedAt;
    build.push(s);
  });
  useAppEvent("build:log-lines", (added) => { if (logLoaded.current) setLines((l) => appendLines(l, added)); });

  return { value: build.value, error: build.error, reload: build.reload, lines };
}

/** The clock, ticking each second while `active`. */
export function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);
  return now;
}
