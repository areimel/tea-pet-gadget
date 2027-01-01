import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";
import { COLOR_TOKENS, SEMANTIC_COLOR_TOKENS, SIZE_TOKENS, TEXT_SIZES } from "../theme/tokenList";

const twMerge = extendTailwindMerge<"px-shadow">({
  extend: {
    theme: { color: [...COLOR_TOKENS, ...SEMANTIC_COLOR_TOKENS], text: [...TEXT_SIZES], spacing: [...SIZE_TOKENS] },
    // The three pixel frames are each a whole box-shadow: the last one wins.
    classGroups: { "px-shadow": ["px-border", "px-card", "px-button"] },
  },
});

/** Joins class names (clsx) and lets a later Tailwind class replace an earlier one of the same kind. */
export const cn = (...inputs: ClassValue[]): string => twMerge(clsx(inputs));
