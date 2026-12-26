// A `serialport` port in the shape of the Web Serial port that esptool-js uses (WebSerialLike).
// The package is loaded only when a port is opened, never when this file is loaded.
import type { WebSerialLike } from "../../shared/flash/esptoolDevice";

/** The part of a `serialport` SerialPort that is used here. */
export interface NodePort {
  readonly isOpen: boolean;
  open(cb: (e: Error | null) => void): void;
  close(cb: (e: Error | null) => void): void;
  write(data: Uint8Array, cb: (e: Error | null | undefined) => void): unknown;
  drain(cb: (e: Error | null) => void): void;
  set(flags: { dtr: boolean; rts: boolean; brk: boolean }, cb: (e: Error | null) => void): void;
  update(options: { baudRate: number }, cb: (e: Error | null) => void): void;
  on(event: "data", listener: (data: Uint8Array) => void): unknown;
  on(event: "close" | "error", listener: (e?: Error | null) => void): unknown;
}

export type NodePortCtor = new (options: { path: string; baudRate: number; autoOpen: false }) => NodePort;

export interface PortIds {
  path: string;
  vendorId?: number;
  productId?: number;
}

export interface SerialTimeouts {
  open: number;
  io: number;
  close: number;
}

const TIMEOUTS: SerialTimeouts = { open: 5000, io: 10_000, close: 3000 };

export interface WebSerialOptions {
  load?: () => Promise<NodePortCtor>;
  timeouts?: Partial<SerialTimeouts>;
}

const loadSerialPort = async (): Promise<NodePortCtor> => (await import("serialport")).SerialPort as unknown as NodePortCtor;

/**
 * One operation as a promise, with a time limit. The timer also keeps the program alive: a promise that
 * nothing holds open would let Node end silently, with exit code 0.
 */
function timed(what: string, ms: number, run: (cb: (e?: Error | null) => void) => unknown, late?: () => void): Promise<void> {
  return new Promise<void>((done, fail) => {
    let over = false;
    const timer = setTimeout(() => { over = true; fail(new Error(`The serial port did not answer in time (${what}).`)); }, ms);
    const settle = (e?: Error | null): void => {
      if (over) {
        if (!e) late?.();
        return;
      }
      over = true;
      clearTimeout(timer);
      if (e) fail(e); else done();
    };
    try {
      run(settle);
    } catch (e) {
      settle(e as Error);
    }
  });
}

export function webSerialPort(id: PortIds, options: WebSerialOptions = {}): WebSerialLike {
  const limits = { ...TIMEOUTS, ...options.timeouts };
  let port: NodePort | null = null;
  let opening = false;
  let readable: ReadableStream<Uint8Array> | null = null;
  let writable: WritableStream<Uint8Array> | null = null;
  let input: ReadableStreamDefaultController<Uint8Array> | null = null;
  // serialport's set() puts every flag it is not given back to its default, Web Serial leaves it alone:
  // the whole state is kept here and sent every time.
  let flags = { dtr: true, rts: true, brk: false };

  const newReadable = (): ReadableStream<Uint8Array> => new ReadableStream<Uint8Array>({
    start: (c) => { input = c; },
    cancel: () => { input = null; readable = null; },
  });
  const newWritable = (): WritableStream<Uint8Array> => new WritableStream<Uint8Array>({
    write: async (chunk) => {
      const p = opened();
      await timed("write", limits.io, (cb) => p.write(Buffer.from(chunk), cb));
      await timed("write", limits.io, (cb) => p.drain(cb));
    },
    close: () => { writable = null; },
  });

  function opened(): NodePort {
    if (!port?.isOpen) throw new Error("The port is closed");
    return port;
  }
  function forget(): void {
    port = null; input = null; readable = null; writable = null;
  }
  /** The port went away by itself: unplugged, or the device restarted. */
  function lost(p: NodePort, e?: Error | null): void {
    if (port !== p) return;
    const error = new Error(e?.message ?? "The device has been lost");
    error.name = "NetworkError";
    input?.error(error);
    forget();
    if (p.isOpen) p.close(() => {});
  }

  return {
    get readable() { return port?.isOpen ? (readable ??= newReadable()) : null; },
    get writable() { return port?.isOpen ? (writable ??= newWritable()) : null; },
    getInfo: () => ({ usbVendorId: id.vendorId, usbProductId: id.productId }),
    async open({ baudRate }) {
      if (port || opening) throw new Error("The port is already open");
      opening = true;
      try {
        const Port = await (options.load ?? loadSerialPort)();
        const p = new Port({ path: id.path, baudRate, autoOpen: false });
        // A port that opens after we gave up is closed again.
        await timed("open", limits.open, (cb) => p.open(cb), () => p.close(() => {}));
        port = p;
        flags = { dtr: true, rts: true, brk: false };
        readable = newReadable();
        p.on("data", (data) => { if (port === p) { readable ??= newReadable(); input?.enqueue(new Uint8Array(data)); } });
        p.on("error", (e) => lost(p, e));
        p.on("close", (e) => lost(p, e));
      } finally {
        opening = false;
      }
    },
    async close() {
      const p = port;
      // Ends a read that is still waiting, so the reader's loop stops.
      try { input?.close(); } catch { /* already ended */ }
      forget();
      if (p?.isOpen) await timed("close", limits.close, (cb) => p.close(cb));
    },
    async setSignals(signals) {
      const p = opened();
      flags = {
        dtr: signals.dataTerminalReady ?? flags.dtr,
        rts: signals.requestToSend ?? flags.rts,
        brk: signals.break ?? flags.brk,
      };
      await timed("signals", limits.io, (cb) => p.set(flags, cb));
    },
    /** Not Web Serial: esptool-js uses it instead of closing and reopening. */
    async setBaudRate(baudRate: number) {
      const p = opened();
      await timed("speed", limits.io, (cb) => p.update({ baudRate }, cb));
    },
  };
}
