import { useEffect } from "react";
import { useAppEvent } from "../hooks/useAppEvent";
import { useLatest } from "../hooks/useLatest";
import { askToClose, closeGuard } from "./closeGuard";
import { fire } from "./ipcSafe";
import type { RouterAction } from "./router";
import type { ConfirmOptions } from "./ShellContext";

interface Options {
  navigate(action: RouterAction): void;
  confirm(o: ConfirmOptions): Promise<boolean>;
}

/** Messages from main that are not menu commands: deep links and the close request. */
export function useShellEvents({ navigate, confirm }: Options): void {
  const nav = useLatest(navigate);
  const ask = useLatest(confirm);

  useAppEvent("app:deep-link", (link) => nav.current({ type: "deep-link", link }));

  // Subscribe first (above), then tell main it may flush a link that arrived during start-up.
  useEffect(() => { fire(() => window.app.invoke("app:ready"), "Announcing the window"); }, []);

  useAppEvent("window:close-requested", () => {
    void closeGuard.closing()
      .then((questions) => askToClose(questions, ask.current))
      .then((ok) => { if (ok) fire(() => window.app.invoke("window:confirm-close"), "Closing the window"); });
  });
}
