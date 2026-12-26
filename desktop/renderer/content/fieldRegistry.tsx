/** Which fields are on screen, so each message lands beside one or in the banner. */
import { createContext, useContext, useLayoutEffect, useMemo, useReducer, useRef, type ReactNode } from "react";
import { formatKeyPath, type KeyPath } from "../../shared/yaml";
import { mapErrors, type MappedErrors } from "./errorMap";
import type { ContentDocApi } from "./useContentDoc";

interface Registry extends MappedErrors { register(key: string): () => void }

const Context = createContext<Registry | null>(null);

/** EditorFrame puts this around everything; editors do not need it themselves. */
export function FieldRegistryProvider({ doc, children }: { doc: ContentDocApi; children: ReactNode }) {
  const counts = useRef(new Map<string, number>());
  const [version, bump] = useReducer((n: number) => n + 1, 0);
  const register = useRef((key: string) => {
    const map = counts.current;
    map.set(key, (map.get(key) ?? 0) + 1);
    bump();
    return () => {
      const left = (map.get(key) ?? 1) - 1;
      if (left > 0) map.set(key, left);
      else map.delete(key);
      bump();
    };
  }).current;
  const { validation, contentId, sinceCheck } = doc;
  const fileName = doc.item?.document;
  const value = useMemo(
    () => ({ register, ...mapErrors(validation, contentId, new Set(counts.current.keys()), fileName, sinceCheck) }),
    [register, validation, contentId, fileName, sinceCheck, version],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

function useRegistry(): Registry {
  const registry = useContext(Context);
  if (!registry) throw new Error("Bound fields must be inside an EditorFrame.");
  return registry;
}

/** For custom controls: marks `path` as on screen and returns its message. */
export function useFieldError(path: KeyPath): string | undefined {
  const { register, byField } = useRegistry();
  const key = formatKeyPath(path);
  useLayoutEffect(() => register(key), [register, key]);
  return byField.get(key);
}

/** What is not beside a field: this item's other messages, and which other items have problems. */
export function useBanner(): Pick<MappedErrors, "banner" | "elsewhere"> {
  const { banner, elsewhere } = useRegistry();
  return { banner, elsewhere };
}
