import { Badge } from "../../components/common/Badge";
import { KeyValue, KeyValueList } from "../../components/common/KeyValue";
import { COLOR_TOKENS, FONT_TOKENS, SIZE_TOKENS, TEXT_SIZES } from "../../theme/tokenList";
import type { CatalogueEntry } from "./types";

interface Props { entries: readonly CatalogueEntry[] }

const TOKEN_COUNT = COLOR_TOKENS.length + FONT_TOKENS.length + SIZE_TOKENS.length + TEXT_SIZES.length;

/** The page's one bold moment: a spec plate with the title and the counts. */
export function PlateHeader({ entries }: Props) {
  const components = entries.filter((e) => e.family !== "foundations").length;
  return (
    <header className="styleguide-plate px-card bg-cream">
      <div className="styleguide-plate-main">
        <p className="styleguide-plate-kicker label">Interface parts catalogue</p>
        <h1 className="styleguide-plate-title">Styleguide</h1>
        <p className="styleguide-plate-lead">Every token and component of this app, drawn from the code it ships.</p>
        <p className="styleguide-plate-limits">
          Hover, focus and pressed states are live: point at a part or press Tab. A click outside closes a pre-opened menu; Reset specimens opens it again.
        </p>
      </div>
      <div className="styleguide-plate-side">
        <KeyValueList>
          <KeyValue label="Sheets">{String(entries.length)}</KeyValue>
          <KeyValue label="Components">{String(components)}</KeyValue>
          <KeyValue label="Tokens">{String(TOKEN_COUNT)}</KeyValue>
          <KeyValue label="Version">{__APP_VERSION__}</KeyValue>
        </KeyValueList>
        <div><Badge variant="solid">Dev build</Badge></div>
      </div>
    </header>
  );
}
