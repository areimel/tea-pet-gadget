/** Which screens of the parsed theme show the pet. Pure. */
import { valueIn } from "../../../shared/edits/values";

/** In the order of `order` (the contract's screens), then the theme's own order. */
export function screensWithPet(theme: unknown, order: readonly string[] = []): string[] {
  const screens = valueIn(theme, ["screens"]);
  if (typeof screens !== "object" || screens === null) return [];
  const rank = (name: string) => (order.includes(name) ? order.indexOf(name) : order.length);
  return Object.entries(screens)
    .filter(([, screen]) => {
      const elements = valueIn(screen, ["elements"]);
      return Array.isArray(elements) && elements.some((e) => valueIn(e, ["type"]) === "pet");
    })
    .map(([name]) => name)
    .sort((a, b) => rank(a) - rank(b));
}
