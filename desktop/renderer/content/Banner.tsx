/** The problems that are not beside a field. Another item's problems are one line each, with a way there. */
import { Button } from "../components/common/Button";
import { useShell } from "../shell/ShellContext";
import { useBanner } from "./fieldRegistry";
import { itemLabel, itemRoute, SECTION_NAMES } from "./itemRoute";
import { useContentItems } from "./useContentItems";

export function Banner({ warnings }: { warnings: string[] }) {
  const { banner, elsewhere } = useBanner();
  const { items } = useContentItems();
  const { navigate } = useShell();
  if (banner.length === 0 && elsewhere.length === 0 && warnings.length === 0) return null;
  const details = banner.filter((line) => line.detail);
  return (
    <div className="editor-banner" role="group" aria-label="Problems">
      <ul>
        {banner.map((line, i) => <li key={`e${i}`} className="editor-banner-error">{line.text}</li>)}
        {elsewhere.map((id) => {
          const label = itemLabel(id, items.find((item) => item.id === id)?.name);
          const route = itemRoute(id);
          return (
            <li key={id} className="editor-banner-other">
              <span className="editor-banner-error">There is also a problem in {label}</span>
              {route && (
                <Button variant="link" onClick={() => navigate({ type: "open", appId: route.appId, recordId: route.recordId ?? undefined })}>
                  Open {SECTION_NAMES[route.appId]}<span className="visually-hidden"> to fix {label}</span>
                </Button>
              )}
            </li>
          );
        })}
        {warnings.map((text, i) => <li key={`w${i}`}>{text}</li>)}
      </ul>
      {details.length > 0 && (
        <details>
          <summary>Details</summary>
          <ul>{details.map((line, i) => <li key={i}>{line.detail}: {line.text}</li>)}</ul>
        </details>
      )}
    </div>
  );
}
