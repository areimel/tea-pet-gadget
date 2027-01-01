import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from "react";
import { brand } from "@tea-pet/brand";
import { APPS } from "../apps/registry";
import { Spinner } from "../components/common/Spinner";
import { ToastHost, useToasts } from "../components/common/Toast";
import { home } from "../home/homeDefinition";
import { useEditedTeas } from "../hooks/useEditedTeas";
import { useSetting } from "../hooks/useSettings";
import { useUpdate } from "../hooks/useUpdate";
import { IS_MAC } from "../utils/platform";
import { AppSidebar } from "./AppSidebar";
import { CommandPalette } from "./CommandPalette";
import { ErrorBoundary } from "./ErrorBoundary";
import { Header } from "./Header";
import { ShellProvider, type ShellApi, type ShellInternals, type TitleInfo } from "./ShellContext";
import { ShortcutHelp } from "./ShortcutHelp";
import { StatusFooter } from "./StatusFooter";
import { UpdateDialog } from "./UpdateDialog";
import { activeCommands, hintFor, keyFor } from "./commandTable";
import { createHandlerRegistry } from "./handlerRegistry";
import { fire } from "./ipcSafe";
import { saveStatus } from "./shellModel";
import { editedBadges, sidebarModel } from "./sidebarModel";
import { useConfirm } from "./useConfirm";
import { useShellCommands } from "./useShellCommands";
import { useShellEvents } from "./useShellEvents";
import { useShellNav } from "./useShellNav";

const SettingsScreen = lazy(() => import("../settings/SettingsScreen").then((m) => ({ default: m.SettingsScreen })));
const HelpScreen = lazy(() => import("../help/HelpScreen"));

/** The frame: header, sidebar, the screen that is open, and the status footer. */
export function AppShell() {
  const toasts = useToasts();
  const confirm = useConfirm();
  const { route, navigate, setGuard } = useShellNav(confirm.confirm);
  const [registry] = useState(createHandlerRegistry);
  const [titleInfo, setTitleInfo] = useState<TitleInfo | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [updateOpen, setUpdateOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useSetting("sidebarOpen");
  const editedTeas = useEditedTeas();
  const update = useUpdate();

  const app = route.view === "home" ? home : route.view === "app" ? APPS.find((a) => a.id === route.appId) ?? null : null;
  const commands = useMemo(() => activeCommands(app, APPS), [app]);
  const togglePalette = useCallback(() => setPaletteOpen((v) => !v), []);
  const toggleShortcuts = useCallback(() => setShortcutsOpen((v) => !v), []);
  const toggleSidebar = useCallback(() => setSidebarOpen(!sidebarOpen), [sidebarOpen, setSidebarOpen]);
  const openMenu = useCallback(() => setMenuOpen(true), []);
  const openUpdate = useCallback(() => setUpdateOpen(true), []);
  const { check: checkNow } = update;
  const checkUpdates = useCallback(() => {
    void checkNow().then((s) => {
      if (s?.release && !s.skipped) setUpdateOpen(true);
      else toasts.push(s ? "info" : "error", s ? "You have the latest version." : "Could not check for updates.");
    });
  }, [checkNow, toasts.push]);
  const commandsEnabled = !paletteOpen && !shortcutsOpen && !confirm.open && !updateOpen;

  useShellCommands({
    registry, commands, activeApp: app, navigate, togglePalette, toggleHelp: toggleShortcuts, toggleSidebar, openMenu,
    checkUpdates, commandsEnabled,
  });
  useShellEvents({ navigate, confirm: confirm.confirm });

  const name = app?.name ?? (route.view === "help" ? "Help" : "Settings");
  useEffect(() => { document.title = route.view === "home" ? brand.name : `${name} - ${brand.name}`; }, [route.view, name]);

  const hintOf = useCallback((id: string) => hintFor(commands, id, IS_MAC), [commands]);
  const api = useMemo<ShellApi>(() => ({
    route, navigate, toast: toasts.push, confirm: confirm.confirm, hint: hintOf, openUpdate,
  }), [route, navigate, toasts.push, confirm.confirm, hintOf, openUpdate]);
  const internals = useMemo<ShellInternals>(() => ({ registry, setTitleInfo, setGuard }), [registry, setGuard]);

  const logError = (e: Error) => fire(() => window.app.invoke("log:write", "error", `${name}: ${e.stack ?? e.message}`.slice(0, 2000)), "Writing the log");
  const runnable = paletteOpen ? commands.filter((c) => registry.has(c.id)) : [];
  const Screen = app ? app.component : route.view === "help" ? HelpScreen : SettingsScreen;
  const sidebar = sidebarModel({ home, apps: APPS, route, open: sidebarOpen, badges: editedBadges(editedTeas) });

  return (
    <ShellProvider api={api} internals={internals}>
      <div className="relative flex h-full flex-col" data-view={route.view}>
        <Header
          name={name} sidebarOpen={sidebarOpen} onSidebar={toggleSidebar} hintOf={hintOf}
          paletteKey={keyFor(commands, "shell.palette")} onPalette={togglePalette}
          app={app} registry={registry} commandsEnabled={commandsEnabled} menuOpen={menuOpen} onMenuOpenChange={setMenuOpen}
          update={update.state} onUpdate={openUpdate}
        />
        <div className="flex min-h-0 flex-1">
          <AppSidebar model={sidebar} open={sidebarOpen} navigate={navigate} />
          <main className="tufts relative min-h-0 min-w-0 flex-1 overflow-auto" id="content">
            <ErrorBoundary resetKey={app?.id ?? route.view} onError={logError}>
              <Suspense fallback={<div className="app-root grid place-items-center"><Spinner label={`Loading ${name}`} /></div>}><Screen /></Suspense>
            </ErrorBoundary>
          </main>
        </div>
        <StatusFooter status={saveStatus(titleInfo)} />
        {/* A failed save is the one state worth interrupting for; "Saving" and "Saved" would be read on every pause in typing. */}
        {titleInfo?.saveState === "error" && <span role="alert" className="visually-hidden">Save failed</span>}
        {paletteOpen && <CommandPalette commands={runnable} onRun={(id) => registry.run(id)} onClose={() => setPaletteOpen(false)} />}
        {shortcutsOpen && <ShortcutHelp commands={commands} onClose={() => setShortcutsOpen(false)} />}
        {updateOpen && <UpdateDialog update={update} onClose={() => setUpdateOpen(false)} />}
        {confirm.node}
        <ToastHost items={toasts.items} onDismiss={toasts.dismiss} />
      </div>
    </ShellProvider>
  );
}
