import { useCallback, useMemo, useReducer, useRef } from "react";
import { APPS } from "../apps/registry";
import { useLatest } from "../hooks/useLatest";
import { askToLeave, closeGuard, type Settle } from "./closeGuard";
import { leavesSheet, routerReducer, type Route, type RouterAction } from "./router";
import type { ConfirmOptions } from "./ShellContext";

const APP_IDS = APPS.map((a) => a.id);
const reducer = (route: Route, action: RouterAction): Route => routerReducer(route, action, APP_IDS);

/**
 * Route state plus the navigation guard. `navigate` asks `confirm` first when a screen has set a guard message
 * and the move would leave that screen (after saving, where the screen can); the router itself stays pure.
 */
export function useShellNav(confirm: (o: ConfirmOptions) => Promise<boolean>) {
  const [route, dispatch] = useReducer(reducer, { view: "home" } as Route);
  const routeRef = useLatest(route);
  const guard = useRef<{ message: string | null; settle?: Settle }>({ message: null });
  const moves = useRef(0);                   // a later move replaces one still waiting for its answer

  const navigate = useCallback((action: RouterAction) => {
    const mine = ++moves.current;
    const { message, settle } = guard.current;
    if (!message || !leavesSheet(routeRef.current, reducer(routeRef.current, action))) { dispatch(action); return; }
    void askToLeave(message, settle, confirm).then((ok) => { if (ok && mine === moves.current) dispatch(action); });
  }, [confirm, routeRef]);

  const setGuard = useCallback((message: string | null, settle?: Settle) => {
    guard.current = { message, settle };
    closeGuard.setSheet(message, settle);
  }, []);

  return useMemo(() => ({ route, navigate, setGuard }), [route, navigate, setGuard]);
}
