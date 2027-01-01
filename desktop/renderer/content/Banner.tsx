/** The problems that are not beside a field. Another item's problems are one line each, with a way there. */
import { Button } from "../components/common/Button";
import { Notice } from "../components/common/Notice";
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
  const failed = banner.length > 0 || elsewhere.length > 0;
  return (
    <div className="editor-banner max-h-[30%] shrink-0 overflow-auto px-6 pt-4 pb-1">
      <Notice tone={failed ? "danger" : "plain"} role="group" aria-label="Problems" className="mb-3 text-sm whitespace-pre-line">
        <ul className="m-0 list-none p-0">
          {banner.map((line, i) => <li key={`e${i}`} className="text-danger">{line.text}</li>)}
          {elsewhere.map((id) => {
            const label = itemLabel(id, items.find((item) => item.id === id)?.name);
            const route = itemRoute(id);
            return (
              <li key={id} className="flex flex-wrap items-baseline gap-2">
                <span className="text-danger">There is also a problem in {label}</span>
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
            <summary className="cursor-pointer">Details</summary>
            <ul className="m-0 list-none p-0 wrap-anywhere">{details.map((line, i) => <li key={i}>{line.detail}: {line.text}</li>)}</ul>
          </details>
        )}
      </Notice>
    </div>
  );
}
