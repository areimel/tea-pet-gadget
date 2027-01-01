import credits from "../../../CREDITS.md?raw";
import { useBaseline } from "../hooks/useBaseline";
import { useDeviceLink } from "../hooks/useDeviceLink";
import { cn } from "../utils/cn";
import { creditLine, footerItems, type FooterItem } from "./footerModel";

const CREDIT = creditLine(credits);

function Item({ item }: { item: FooterItem }) {
  if (item.kind === "gap") return <span className="flex-1" aria-hidden="true" />;
  if (item.kind !== "device") return <span>{item.text}</span>;
  return (
    <span className="flex items-center gap-2 text-cream">
      <span aria-hidden="true" className={cn("size-2 flex-none", item.online ? "bg-online" : "bg-dusk-hover")} />
      {item.text}
    </span>
  );
}

/** The dark strip under every screen: what USB shows, what was installed from here, the save state, the art credit. */
export function StatusFooter({ status = null }: { status?: string | null }) {
  const items = footerItems({ link: useDeviceLink(), baseline: useBaseline(), status, credit: CREDIT });
  return (
    <footer className="dusk flex min-h-footer flex-wrap items-center gap-x-5 gap-y-1 bg-dusk px-4 text-sm font-bold text-dusk-text">
      {items.map((item) => <Item key={item.kind} item={item} />)}
    </footer>
  );
}
