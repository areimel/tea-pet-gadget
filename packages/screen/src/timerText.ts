/** The firmware's timer texts (firmware/lib/timer/src/TimerText.h), as the device writes them. Pure. */

/** "m:ss" from milliseconds, rounded up to the next whole second. Minutes are capped at 99. */
export function clockText(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const minutes = Math.floor(total / 60);
  const [m, s] = minutes > 99 ? [99, 59] : [minutes, total % 60];
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** "STEEP 2/6" for a 0-based steep index. */
export const steepText = (index: number, count: number): string => `STEEP ${index + 1}/${count}`;

/** "7 STEEPS", or "1 STEEP". */
export const steepsText = (count: number): string => `${count} ${count === 1 ? "STEEP" : "STEEPS"}`;

/** "95C". */
export const tempText = (celsius: number): string => `${celsius}C`;

/** "2/6" for a 1-based position. */
export const positionText = (position: number, count: number): string => `${position}/${count}`;
