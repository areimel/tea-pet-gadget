import { useCallback, useMemo, useReducer, useRef } from "react";
import { APPS } from "../apps/registry";
import { useLatest } from "../hooks/useLatest";
import { closeGuard } from "./closeGuard";
import { leavesSheet, routerReducer, type Route, type RouterAction } from "./router";
import type { ConfirmOptions } from "./ShellContext";

const APP_IDS = APPS.map((a) => a.id);
const reducer = (route: Route, action: RouterAction): Route => routerReducer(route, action, APP_IDS);

/**
 * Route state plus the navigation guard. `navigate` asks `confirm` first when a screen has set a guard message
 * and the move would leave that screen; the router itself stays pure.
 */
export function useShellNav(confirm: (o: ConfirmOptions) => Promise<boolean>) {
  const [route, dispatch] = useReducer(reducer, { view: "home" } as Route);
  const routeRef = useLatest(route);
  const guard = useRef<string | null>(null);

  const navigate = useCallback((action: RouterAction) => {
    const message = guard.current;
    if (!message || !leavesSheet(routeRef.current, reducer(routeRef.current, action))) { dispatch(action); return; }
    void confirm({ title: "Leave this screen?", body: message, confirmLabel: "Leave screen", cancelLabel: "Stay here", danger: true })
      .then((ok) => { if (ok) dispatch(action); });
  }, [confirm, routeRef]);

  const setGuard = useCallback((message: string | null) => {
    guard.current = message;
    closeGuard.setSheet(message);
  }, []);

  return useMemo(() => ({ route, navigate, setGuard }), [route, navigate, setGuard]);
}
