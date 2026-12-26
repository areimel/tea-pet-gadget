// An in-memory stand-in for a `serialport` port: nothing here touches a real one.
import type { NodePort, NodePortCtor } from "../../cli/serial/webSerialPort";

export class FakePort implements NodePort {
  isOpen = false;
  written: number[] = [];
  sets: { dtr: boolean; rts: boolean; brk: boolean }[] = [];
  speeds: number[] = [];
  /** Operations that never call back. */
  stuck = new Set<string>();
  openError: Error | null = null;
  private listeners: Record<string, ((x?: unknown) => void)[]> = {};
  private pendingOpen: (() => void) | null = null;

  constructor(readonly options: { path: string; baudRate: number; autoOpen: false }) {}

  private answer(op: string, cb: (e: Error | null) => void, e: Error | null = null): void {
    if (!this.stuck.has(op)) queueMicrotask(() => cb(e));
  }
  open(cb: (e: Error | null) => void): void {
    const go = (): void => { this.isOpen = !this.openError; cb(this.openError); };
    if (this.stuck.has("open")) this.pendingOpen = go;
    else queueMicrotask(go);
  }
  openLate(): void { this.pendingOpen?.(); }
  close(cb: (e: Error | null) => void): void { this.isOpen = false; this.answer("close", cb); }
  write(data: Uint8Array, cb: (e: Error | null | undefined) => void): void { this.written.push(...data); this.answer("write", cb); }
  drain(cb: (e: Error | null) => void): void { this.answer("drain", cb); }
  set(flags: { dtr: boolean; rts: boolean; brk: boolean }, cb: (e: Error | null) => void): void {
    this.sets.push({ ...flags });
    this.answer("set", cb);
  }
  update(o: { baudRate: number }, cb: (e: Error | null) => void): void { this.speeds.push(o.baudRate); this.answer("update", cb); }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  on(event: string, listener: (x?: any) => void): this {
    (this.listeners[event] ??= []).push(listener);
    return this;
  }
  emit(event: "data" | "close" | "error", value?: unknown): void { for (const l of this.listeners[event] ?? []) l(value); }
  unplug(): void { this.isOpen = false; this.emit("close", new Error("unplugged")); }
}

export function fakeCtor(prepare?: (p: FakePort) => void) {
  const made: FakePort[] = [];
  const ctor: NodePortCtor = class extends FakePort {
    constructor(o: ConstructorParameters<typeof FakePort>[0]) { super(o); made.push(this); prepare?.(this); }
  };
  return { made, load: async () => ctor };
}
