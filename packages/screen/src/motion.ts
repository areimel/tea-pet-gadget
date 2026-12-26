import type { PetMotion } from "./types";

/** Movement of the whole pet on top of its animation: a port of firmware/lib/pet/src/PetMotion.h,
 *  whole-number arithmetic included. A test reads the constants out of the header. */
export const HOP_PERIOD_MS = 600;
export const HOP_PEAK_PX = 6;
export const PACE_PERIOD_MS = 2400;
export const PACE_AMPLITUDE_PX = 8;

export interface Offset {
  dx: number;
  dy: number;
}

const div = (a: number, b: number) => Math.floor(a / b);

/** The offset in canvas pixels `elapsedMs` after the motion began. */
export function motionOffset(motion: PetMotion, elapsedMs: number): Offset {
  const t = Math.floor(Math.max(0, elapsedMs));
  if (motion === "hop") {
    const p = t % HOP_PERIOD_MS;
    const num = 4 * p * (HOP_PERIOD_MS - p) * HOP_PEAK_PX;
    const square = HOP_PERIOD_MS * HOP_PERIOD_MS;
    const up = div(num + div(square, 2), square);
    return { dx: 0, dy: up ? -up : 0 };
  }
  if (motion === "pace") {
    const p = t % PACE_PERIOD_MS;
    const q = div(PACE_PERIOD_MS, 4);
    const half = div(q, 2);
    const a = PACE_AMPLITUDE_PX;
    if (p < q) return { dx: div(p * a + half, q), dy: 0 };
    if (p < 3 * q) return { dx: a - div((p - q) * a * 2 + half, 2 * q), dy: 0 };
    return { dx: -a + div((p - 3 * q) * a + half, q), dy: 0 };
  }
  return { dx: 0, dy: 0 };
}
