import type { Device3DViewer } from "./types";

/**
 * Lets a page script reach a viewer before or after it has loaded. The
 * viewer loads lazily (when its element nears the viewport), so ask by element:
 * `viewerFor(host).then(v => v.setView("front"))`. Rejects if it fell back to 2D.
 */
interface Slot {
  promise: Promise<Device3DViewer>;
  resolve(v: Device3DViewer): void;
  reject(e: unknown): void;
}
const slots = new WeakMap<HTMLElement, Slot>();

function slot(host: HTMLElement): Slot {
  let s = slots.get(host);
  if (!s) {
    let resolve!: Slot["resolve"], reject!: Slot["reject"];
    const promise = new Promise<Device3DViewer>((res, rej) => ((resolve = res), (reject = rej)));
    promise.catch(() => {});
    s = { promise, resolve, reject };
    slots.set(host, s);
  }
  return s;
}

export const viewerFor = (host: HTMLElement): Promise<Device3DViewer> => slot(host).promise;
export const publishViewer = (host: HTMLElement, v: Device3DViewer) => slot(host).resolve(v);
export const failViewer = (host: HTMLElement, e: unknown) => slot(host).reject(e);
