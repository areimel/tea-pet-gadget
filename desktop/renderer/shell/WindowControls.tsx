import { Icon, type IconName } from "../components/common/Icon";
import { useWindowFrame } from "../hooks/useWindowFrame";
import { cn } from "../utils/cn";
import { IS_MAC } from "../utils/platform";
import { fire } from "./ipcSafe";
import { HEADER_BUTTON } from "./PinButton";

/** Minimize, maximize or restore, and close, for the frameless window. Mac keeps its own traffic lights. */
export function WindowControls() {
  const { maximized, fullscreen } = useWindowFrame();
  if (IS_MAC || fullscreen) return null;
  const run = (a: "minimize" | "toggleMaximize" | "close") => () =>
    fire(() => window.app.invoke("window:run", a), "Running a window action");
  const button = (label: string, icon: IconName, action: Parameters<typeof run>[0], extra = "") => (
    <button type="button" title={label} aria-label={label} className={cn(HEADER_BUTTON, extra)} onClick={run(action)}>
      <Icon name={icon} size={12} />
    </button>
  );
  return (
    <div className="ml-2 flex shrink-0 [-webkit-app-region:no-drag]">
      {button("Minimize", "minimize", "minimize")}
      {button(maximized ? "Restore" : "Maximize", maximized ? "restore" : "maximize", "toggleMaximize")}
      {button("Close", "close", "close", "hover:bg-danger hover:text-cream")}
    </div>
  );
}
