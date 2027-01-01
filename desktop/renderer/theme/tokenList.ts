// The token names of tokens.css (without the Tailwind namespace). utils/cn.ts teaches them to tailwind-merge,
// and tests/theme.test.ts checks these lists against the CSS in both directions.

/** `--color-*`: the palette. */
export const COLOR_TOKENS = [
  "meadow", "band", "edge",
  "cream", "sand", "tile-hover", "paper",
  "bark", "ink", "muted", "muted-strong",
  "amber", "amber-edge", "amber-light", "amber-selected",
  "bar", "bar-on",
  "dusk", "dusk-side", "dusk-field", "dusk-hover", "dusk-text",
  "focus", "focus-dusk", "online", "danger", "success",
  "gadget-body", "gadget-rim", "key-a", "key-a-light", "key-b", "key-b-light",
] as const;

/** `--color-*`: shadcn's names for colours of the palette. */
export const SEMANTIC_COLOR_TOKENS = [
  "background", "foreground", "card", "card-foreground", "popover", "popover-foreground",
  "primary", "primary-foreground", "secondary", "secondary-foreground", "accent", "accent-foreground",
  "muted-foreground", "destructive", "destructive-foreground", "border", "input", "ring",
] as const;

/** `--text-*` */
export const TEXT_SIZES = ["xs", "sm", "md", "base", "lg", "xl", "2xl", "3xl", "4xl"] as const;

/** `--font-*` */
export const FONT_TOKENS = ["sans", "display", "mono"] as const;

/** `--spacing-*`: named sizes, as in `h-control-md` or `w-sidebar`. */
export const SIZE_TOKENS = [
  "control-sm", "control-md", "control-lg", "header", "footer", "sidebar", "sidebar-closed",
] as const;
