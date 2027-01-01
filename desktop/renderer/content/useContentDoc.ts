import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import type { ContentId, ContentItem, PickedPng, ValidationResult } from "../../shared/ipc/content";
import { isContentFileName } from "../../shared/ipc/content";
import { parse, YamlEditError } from "../../shared/yaml";
import { useAppEvent } from "../hooks/useAppEvent";
import { useCommandHandlers, useNavigationGuard, useShell, useTitleInfo } from "../shell/ShellContext";
import { errorMessage } from "../utils/errorMessage";
import { isDirty, openState, reduce, type DocAction, type DocState, type PendingImages } from "./docState";
import { pendingUrl } from "./imageCache";
import { saveContent } from "./saveDoc";
import { createSaver } from "./saver";
import { useLatest } from "../hooks/useLatest";
import { useImageCache } from "./useImageCache";
import { changesSince, type SinceCheck } from "./staleness";

export interface SectionCommands { save: string; undo: string; redo: string }

export interface ContentDocApi {
  contentId: ContentId | null;
  /** The item's entry in content:list: name, origin, active, file names. */
  item: ContentItem | null;
  status: "loading" | "ready" | "failed";
  loadError: string | null;
  text: string;
  /** The parsed document; undefined while loading or when `parseError` is set. */
  value: unknown;
  parseError: { message: string; line: number } | null;
  dirty: boolean;
  saving: boolean;
  /** The text of the write under way. */
  sending: string | null;
  canUndo: boolean;
  canRedo: boolean;
  images: PendingImages;
  /** Applies a pure edit. False (with a toast) when the YAML cannot be edited that way. */
  edit(fn: (text: string) => string, mergeKey?: string): boolean;
  setImage(name: string, image: PickedPng): void;
  /** Asks for a PNG and holds it as `name` until Save. */
  pickImage(name: string): Promise<PickedPng | null>;
  /** The pending picture, else the stored one; undefined until read. */
  imageUrl(name: string): string | undefined;
  undo(): void;
  redo(): void;
  save(): Promise<void>;
  /** True once the latest text is on disk (waiting for a write under way); false when a write fails. */
  flush(): Promise<boolean>;
  /** Back to the file on disk, dropping unsaved changes. */
  reload(): Promise<void>;
  validation: ValidationResult | null;
  /** Set when the check itself could not run (not the same as `validation.ran === false`). */
  checkError: string | null;
  checking: boolean;
  /** How the text differs from what `validation` is about; null when it does not. */
  sinceCheck: SinceCheck | null;
  validate(): Promise<void>;
}

/**
 * The one hook of an editor. Use it once per section: it owns the commands, the leave guard and the title mark.
 * `saveOnLeave` (a screen that saves by itself): leaving or closing saves first and asks only if that fails.
 */
export function useContentDoc(
  contentId: ContentId | null, commands: SectionCommands, options: { saveOnLeave?: boolean } = {},
): ContentDocApi {
  const { toast, confirm } = useShell();
  const stateRef = useRef<DocState>(openState(contentId));
  const [, render] = useReducer((n: number) => n + 1, 0);
  const dispatch = useCallback((action: DocAction) => {
    const next = reduce(stateRef.current, action);
    if (next !== stateRef.current) { stateRef.current = next; render(); }
  }, []);
  const [item, setItem] = useState<ContentItem | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [validation, setValidation] = useState<ValidationResult | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const sending = useRef<string | null>(null);
  const checkRun = useRef(0);
  const cache = useImageCache();

  const validate = useCallback(async () => {
    const run = ++checkRun.current;
    setChecking(true);
    try {
      const result = await window.app.invoke("content:validate");
      if (run !== checkRun.current) return;
      setValidation(result);
      dispatch({ type: "checked" });
      setCheckError(null);
    } catch (e) {
      if (run !== checkRun.current) return;
      setValidation(null);
      setCheckError(errorMessage(e));
    }
    setChecking(false);
  }, [dispatch]);

  const reload = useCallback(async () => {
    if (!contentId) return;
    try {
      const doc = await window.app.invoke("content:read", contentId);
      if (stateRef.current.id !== contentId) return;
      dispatch({ type: "load", id: contentId, doc });
      setLoadError(null);
    } catch (e) {
      if (stateRef.current.id === contentId) setLoadError(errorMessage(e));
    }
  }, [contentId, dispatch]);

  useEffect(() => {
    dispatch({ type: "open", id: contentId });
    setItem(null);
    setLoadError(null);
    setSaveFailed(false);
    if (!contentId) return;
    void reload();
    void validate();
    window.app.invoke("content:list").then(
      (items) => { if (stateRef.current.id === contentId) setItem(items.find((i) => i.id === contentId) ?? null); },
      (e: unknown) => console.warn("content:list failed:", e),
    );
  }, [contentId, dispatch, reload, validate]);

  useAppEvent("content:changed", (items) => {
    const current = stateRef.current;
    setItem(items.find((i) => i.id === current.id) ?? null);
    if (!contentId || !current.loaded || isDirty(current) || saver.busy()) return;
    window.app.invoke("content:read", contentId).then((doc) => {
      const now = stateRef.current;
      if (now.id !== contentId || isDirty(now) || doc.revision === now.revision) return;
      dispatch({ type: "load", id: contentId, doc });
      void validate();
    }, (e: unknown) => console.warn("content:read failed:", e));
  });

  const state = stateRef.current.id === contentId ? stateRef.current : openState(contentId);
  const parsed = useMemo(() => (state.loaded ? parse(state.text) : null), [state.loaded, state.text]);
  const dirty = isDirty(state);
  const sinceCheck = useMemo(() => changesSince(state.checkedText, state.text), [state.checkedText, state.text]);

  const edit = useCallback((fn: (text: string) => string, mergeKey?: string) => {
    try {
      dispatch({ type: "edit", text: fn(stateRef.current.text), mergeKey, now: Date.now() });
      setSaveFailed(false);
      return true;
    } catch (e) {
      if (!(e instanceof YamlEditError)) throw e;
      console.warn("Edit refused:", e.message);
      toast("error", "That change can't be made to this file.");
      return false;
    }
  }, [dispatch, toast]);

  const setImage = useCallback((name: string, image: PickedPng) => {
    if (!isContentFileName(name)) { toast("error", "That picture's file name can't be used."); return; }
    dispatch({ type: "image", name, image, now: Date.now() });
  }, [dispatch, toast]);

  const pickImage = async (name: string) => {
    try {
      const image = await window.app.invoke("content:pick-png");
      if (image && stateRef.current.id === contentId) setImage(name, image);
      return image;
    } catch (e) {
      toast("error", errorMessage(e));
      return null;
    }
  };

  const write = async (): Promise<boolean> => {
    const start = stateRef.current;
    if (!contentId || !start.loaded || !isDirty(start)) return !isDirty(start);
    sending.current = start.text;
    setSaving(true);
    const sent = { text: start.text, images: start.images };
    const outcome = await saveContent({
      write: (text, revision, images) => window.app.invoke("content:write", contentId, text, revision, images),
      read: () => window.app.invoke("content:read", contentId),
      confirm,
    }, sent, start.revision);
    setSaving(false);
    setSaveFailed(outcome.kind === "failed");
    if (outcome.kind === "failed") toast("error", `Not saved: ${outcome.message}`);
    if (outcome.kind === "reload") dispatch({ type: "load", id: contentId, doc: outcome.doc });
    if (outcome.kind === "saved") {
      cache.invalidate();
      dispatch({ type: "saved", id: contentId, doc: outcome.doc, sent });
    }
    // Not waited for: the check takes a while, and the file is already as it will stay.
    if (outcome.kind === "reload" || outcome.kind === "saved") void validate();
    return outcome.kind === "saved";
  };

  const latestWrite = useLatest(write);
  const [saver] = useState(() => createSaver({ dirty: () => isDirty(stateRef.current), write: () => latestWrite.current() }));
  const save = useCallback(async () => { await saver.save(); }, [saver]);
  /** For leaving: nothing is lost either when the owner chose the newer file over their changes. */
  const settle = useCallback(async () => (await saver.flush()) || !isDirty(stateRef.current), [saver]);

  const undo = () => dispatch({ type: "undo" });
  const redo = () => dispatch({ type: "redo" });

  useCommandHandlers({ [commands.save]: () => void save(), [commands.undo]: undo, [commands.redo]: redo });
  useNavigationGuard(dirty ? "You have unsaved changes. Leaving will lose them." : null, options.saveOnLeave ? settle : undefined);
  useTitleInfo({ saveState: saving ? "saving" : saveFailed ? "error" : dirty ? "unsaved" : "saved" });

  return {
    contentId, item,
    status: state.loaded ? "ready" : loadError ? "failed" : "loading",
    loadError,
    text: state.text,
    value: parsed?.ok ? parsed.value : undefined,
    parseError: parsed && !parsed.ok ? { message: parsed.message, line: parsed.line } : null,
    dirty, saving, sending: saving ? sending.current : null,
    canUndo: state.undo.length > 0,
    canRedo: state.redo.length > 0,
    images: state.images,
    edit, setImage, pickImage,
    imageUrl: (name) => {
      const pending = state.images[name];
      return pending ? pendingUrl(pending) : contentId ? cache.get(contentId, name) : undefined;
    },
    undo, redo, save, flush: saver.flush, reload,
    validation, checkError, checking, sinceCheck, validate,
  };
}
