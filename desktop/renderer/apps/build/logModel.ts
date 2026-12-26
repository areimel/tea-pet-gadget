/** How many log lines the page keeps. */
export const LOG_LIMIT = 500;

export function appendLines(lines: readonly string[], added: readonly string[]): string[] {
  return [...lines, ...added].slice(-LOG_LIMIT);
}

/** True when the view is at (or within a line of) its end, so new lines should keep it there. */
export function isAtBottom(el: { scrollTop: number; clientHeight: number; scrollHeight: number }): boolean {
  return el.scrollHeight - el.scrollTop - el.clientHeight <= 24;
}
