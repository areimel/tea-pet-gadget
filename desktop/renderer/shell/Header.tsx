import { brand } from "@tea-pet/brand";
import type { AppDefinition } from "../apps/types";
import { Icon } from "../components/common/Icon";
import { Kbd } from "../components/common/Kbd";
import type { UpdateState } from "../../shared/ipc/update";
import { useWindowFrame } from "../hooks/useWindowFrame";
import { cn } from "../utils/cn";
import { IS_MAC } from "../utils/platform";
import { AppMenu } from "./AppMenu";
import type { HandlerRegistry } from "./handlerRegistry";
import { HEADER_BUTTON, PinButton } from "./PinButton";
import { UpdateBadge } from "./UpdateBadge";
import { WindowControls } from "./WindowControls";

interface Props {
  /** The breadcrumb: the name of the screen that is open. */
  name: string;
  sidebarOpen: boolean;
  onSidebar(): void;
  /** Tooltip text per command id, from the command table. */
  hintOf(id: string): string;
  /** The palette command's key, from the command table. */
  paletteKey?: string;
  onPalette(): void;
  app: AppDefinition | null;
  registry: HandlerRegistry;
  commandsEnabled: boolean;
  menuOpen: boolean;
  onMenuOpenChange(open: boolean): void;
  update: UpdateState | null;
  onUpdate(): void;
}

const NO_DRAG = "[-webkit-app-region:no-drag]";

/** The window frame: the sidebar toggle, where you are, the command palette and the window's own buttons. */
export function Header(p: Props) {
  const { fullscreen, focused } = useWindowFrame();
  return (
    <header className={cn("dusk flex h-header shrink-0 items-center gap-3 bg-dusk pr-2 pl-3 text-cream [-webkit-app-region:drag]",
      // The Mac draws its traffic lights over the left end.
      IS_MAC && "pl-[78px]", !focused && "text-dusk-text")}>
      <button type="button" className={cn(HEADER_BUTTON, NO_DRAG)} aria-label="Show or hide the sidebar"
        title={p.hintOf("shell.sidebar")} aria-expanded={p.sidebarOpen} aria-controls="sidebar" onClick={p.onSidebar}>
        <Icon name="sidebar" />
      </button>
      <span className="font-display text-2xl leading-none whitespace-nowrap">{brand.name}</span>
      <nav aria-label="Breadcrumb" className="flex min-w-0 gap-3 font-semibold text-dusk-text max-[760px]:hidden">
        <span aria-hidden="true">/</span>
        <span aria-current="page" className="truncate">{p.name}</span>
      </nav>
      <div className="min-w-0 flex-1 self-stretch" />
      <button type="button" aria-label="Search commands" title={p.hintOf("shell.palette")} onClick={p.onPalette}
        className={cn("flex h-8 w-[260px] shrink items-center gap-2.5 bg-dusk-field pr-2 pl-2.5 text-md font-semibold text-dusk-text hover:bg-dusk-hover max-[760px]:w-auto", NO_DRAG)}>
        <Icon name="search" size={12} />
        <span className="flex-1 truncate text-left max-[760px]:hidden">Search commands</span>
        {p.paletteKey && <Kbd k={p.paletteKey} />}
      </button>
      <div className={cn("flex shrink-0 items-center gap-1", NO_DRAG)}>
        <AppMenu app={p.app} registry={p.registry} commandsEnabled={p.commandsEnabled} open={p.menuOpen}
          onOpenChange={p.onMenuOpenChange} title={p.hintOf("shell.menu")} />
        <UpdateBadge state={p.update} onOpen={p.onUpdate} />
        {!fullscreen && <PinButton />}
      </div>
      <WindowControls />
    </header>
  );
}
