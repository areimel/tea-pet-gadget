import { useCallback, useEffect, useState } from "react";
import type { ContentId, ContentItem, Contract } from "../../shared/ipc/content";
import { useAppEvent } from "../hooks/useAppEvent";
import { useShell } from "../shell/ShellContext";
import { errorMessage } from "../utils/errorMessage";
import { itemsOfKind, selectedItem, type ItemKind } from "./items";

/** content:list, kept up to date. */
export function useContentItems() {
  const [items, setItems] = useState<ContentItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const refresh = useCallback(async () => {
    try {
      setItems(await window.app.invoke("content:list"));
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);
  useEffect(() => void refresh(), [refresh]);
  useAppEvent("content:changed", setItems);
  return { items, error, refresh };
}

export interface ItemSelection {
  kind: ItemKind;
  items: ContentItem[];
  selected: ContentId | null;
  select(id: ContentId): void;
  refresh(): Promise<void>;
  error: string | null;
}

/** Which pet or theme is being edited. Starts on the one the route names, else the one in use. */
export function useItemSelection(kind: ItemKind): ItemSelection {
  const { items, error, refresh } = useContentItems();
  const { route } = useShell();
  const wanted: ContentId | null = route.view === "app" && route.recordId ? `${kind}:${route.recordId}` : null;
  const [chosen, select] = useState<ContentId | null>(wanted);
  // Each navigation makes a new route, so opening the same record again selects it again.
  useEffect(() => { if (wanted) select(wanted); }, [route]);
  const own = itemsOfKind(items, kind);
  const current = selectedItem(own, chosen);
  // Pin the default, so "Use on device" or a change elsewhere does not move the editor to another item.
  useEffect(() => { if (current && current.id !== chosen) select(current.id); }, [current, chosen]);
  return { kind, items: own, selected: current?.id ?? null, select, refresh, error };
}

let contractOnce: Promise<Contract> | null = null;

/** content:contract: the lists of screens, slots, states and the canvas circle. Null until it arrives. */
export function useContract(): { contract: Contract | null; error: string | null } {
  const [state, setState] = useState<{ contract: Contract | null; error: string | null }>({ contract: null, error: null });
  useEffect(() => {
    let live = true;
    const load = () => {
      contractOnce ??= window.app.invoke("content:contract");
      contractOnce.then(
        (contract) => { if (live) setState({ contract, error: null }); },
        (e: unknown) => {
          contractOnce = null; // the tools may be installed later
          if (live) setState({ contract: null, error: errorMessage(e) });
        },
      );
    };
    load();
    return () => { live = false; };
  }, []);
  return state;
}
