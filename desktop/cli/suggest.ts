// Pure: which command or option a mistyped one was meant to be.
/** Edits between two words; two letters typed the wrong way round count as one. */
function distance(a: string, b: string): number {
  let before: number[] = [];
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j], before[j - 2] + 1);
    }
    [before, row] = [row, next];
  }
  return row[b.length];
}

/** How many wrong letters still make a typing mistake in a word of this length. */
const allowed = (word: string): number => (word.length <= 1 ? 0 : word.length <= 4 ? 1 : 2);

/** The option name closest to what was typed, when it is close enough. */
export function closestOption(typed: string, names: readonly string[]): string | undefined {
  const scored = names.map((name) => ({ name, score: distance(typed, name) })).sort((a, b) => a.score - b.score);
  return scored[0] && scored[0].score <= allowed(scored[0].name) && scored[0].score < typed.length ? scored[0].name : undefined;
}

export interface Attempt {
  /** The words that were meant as the command's name, without its arguments. */
  typed: string;
  /** The command, or the first words of several, that was probably meant. */
  meant?: string;
}

/** `words` are the leading words of a command line that names no command; they are compared word by word. */
export function guessCommand(words: readonly string[], names: readonly string[]): Attempt {
  const split = names.map((n) => n.split(" "));
  const starts = split.flatMap((parts) => parts.slice(1).map((_, i) => parts.slice(0, i + 1)));
  let best: { parts: string[]; score: number; used: number; whole: boolean } | undefined;
  for (const [list, whole] of [[split, true], [starts, false]] as const) {
    for (const parts of list) {
      let used = parts.length;
      let score = 0;
      if (words.length >= used && parts.every((p, i) => distance(words[i], p) <= allowed(p))) {
        score = parts.reduce((sum, p, i) => sum + distance(words[i], p), 0);
      } else if (parts.length > 1 && distance(words[0], parts.join("")) <= 1) {
        used = 1;                                   // the space was left out
        score = 1;
      } else continue;
      if (score === 0 || score > 2) continue;
      const better = !best || score < best.score || (score === best.score && (used > best.used || (used === best.used && whole && !best.whole)));
      if (better) best = { parts, score, used, whole };
    }
  }
  if (best) return { typed: words.slice(0, best.used).join(" "), meant: best.parts.join(" ") };
  let known = 0;
  while (known < words.length && split.some((parts) => words.slice(0, known + 1).every((w, i) => parts[i] === w))) known++;
  return { typed: words.slice(0, known + 1).join(" ") };
}
