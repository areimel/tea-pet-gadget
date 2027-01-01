import { Icon } from "../components/common/Icon";
import { useSetting } from "../hooks/useSettings";
import { useWindowFrame } from "../hooks/useWindowFrame";
import { SHELL_COMMANDS } from "../../shared/commands";
import { IS_MAC } from "../utils/platform";
import { hintFor } from "./commandTable";

export const PIN_UNAVAILABLE = "Keep on top isn't available on Wayland. Turn on X11 in Settings, or press Alt+Space and choose Always on top.";

/** A square button in the dark header: the sidebar toggle, the pin and the window controls. */
export const HEADER_BUTTON = "grid size-control-sm shrink-0 place-items-center bg-transparent hover:bg-dusk-hover";

/**
 * Toggles the keepOnTop setting; main applies it to the window. On Wayland the app cannot keep itself on
 * top, so the button stays visible but inert (aria-disabled, so its tooltip still shows) and says why.
 */
export function PinButton() {
  const [keepOnTop, setKeepOnTop] = useSetting("keepOnTop");
  const { canKeepOnTop } = useWindowFrame();
  const on = canKeepOnTop && keepOnTop;
  return (
    <button type="button" aria-label="Keep on top" aria-pressed={on} aria-disabled={!canKeepOnTop}
      className={`${HEADER_BUTTON} aria-disabled:cursor-default aria-disabled:opacity-50 aria-disabled:hover:bg-transparent aria-pressed:bg-dusk-hover aria-pressed:text-focus-dusk`}
      title={canKeepOnTop ? hintFor(SHELL_COMMANDS, "shell.keepOnTop", IS_MAC) : PIN_UNAVAILABLE}
      onClick={() => { if (canKeepOnTop) setKeepOnTop(!keepOnTop); }}>
      <Icon name="pin" size={12} />
    </button>
  );
}
