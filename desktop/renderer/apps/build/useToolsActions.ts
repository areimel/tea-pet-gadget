import { useRef } from "react";
import type { ToolchainState } from "../../../shared/ipc/toolchain";
import { useShell } from "../../shell/ShellContext";
import { errorMessage } from "../../utils/errorMessage";
import { retryRequest, type ToolsActionId, type ToolsRequest } from "./toolsViewModel";

const REMOVE_CONFIRM = {
  title: "Remove the build tools?",
  body: "This does not delete your teas, pets or themes. You can set the tools up again later, which downloads them again.",
  confirmLabel: "Remove",
  danger: true,
};

/** Runs a main-process call and shows a failure as a toast. */
export function useCall(): (call: () => Promise<unknown>) => void {
  const { toast } = useShell();
  return (call) => { call().catch((e: unknown) => toast("error", errorMessage(e))); };
}

export function useToolsActions(state: ToolchainState | null): (action: ToolsActionId) => void {
  const { confirm } = useShell();
  const call = useCall();
  const last = useRef<ToolsRequest | null>(null);

  const request = (r: ToolsRequest) => {
    last.current = r;
    if (r === "repair") call(() => window.app.invoke("toolchain:repair"));
    else if (r === "remove") call(() => window.app.invoke("toolchain:remove"));
    else call(() => window.app.invoke("toolchain:install", r));
  };

  return (action) => {
    switch (action) {
      case "setup-basic": return request("basic");
      case "setup-full": return request("full");
      case "repair": return request("repair");
      case "remove": void confirm(REMOVE_CONFIRM).then((ok) => { if (ok) request("remove"); }); return;
      case "retry": if (state) request(retryRequest(state, last.current)); return;
      case "cancel": return call(() => window.app.invoke("toolchain:cancel"));
    }
  };
}
