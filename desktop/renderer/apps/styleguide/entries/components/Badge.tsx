import { Badge } from "../../../../components/common/Badge";
import { Live } from "../../Live";
import type { CatalogueEntry } from "../../types";

export const entry = {
  id: "badge",
  title: "Badge",
  family: "display",
  source: "renderer/components/common/Badge.tsx",
  exports: ["Badge", "BadgeVariant"],
  purpose: "A small sand chip for a short label: a count, a fact about an item, or a mark on a card header. It can also be a toggle filter or a removable tag, but no screen uses those yet.",
  useFor: [
    "A short label on a card header, such as the count of changes on Home.",
    "The origin of an item in a picker, as variant quiet, and the On device mark on the active one (solid).",
    "A warning on one item, with a title that says what to do (the picker's Original updated).",
  ],
  notFor: [
    "A status with a light and a label, such as Ready or Has a problem: use StatusDot.",
    "A button with a text label and no toggle state: use Button.",
    "A long sentence or a note: use a paragraph; a badge truncates its text with an ellipsis.",
  ],
  snippet: "<Badge>2 changes</Badge>\n<Badge variant=\"quiet\">Made by you</Badge>\n<Badge variant=\"solid\">On device</Badge>",
  specimens: [
    {
      label: "Default",
      render: () => (
        <div className="styleguide-row">
          <Badge>2 changes</Badge>
          <Badge>Sencha</Badge>
        </div>
      ),
    },
    {
      label: "With a count",
      render: () => (
        <div className="styleguide-row">
          <Badge count={4}>Changes</Badge>
        </div>
      ),
      notInUse: true,
    },
    {
      label: "Toggle, live (off, include, exclude)", notInUse: true,
      render: () => (
        <Live initial="off">
          {(state, set) => {
            const next = state === "off" ? "include" : state === "include" ? "exclude" : "off";
            return (
              <div className="styleguide-row">
                <Badge variant="outline" count={3} pressed={state === "include"} excluded={state === "exclude"}
                  title={`Tag: ${state}. Click to change`} onClick={() => set(next)}>Oolong</Badge>
                <span className="hint">{state === "off" ? "Not filtered" : state === "include" ? "Only teas with this tag" : "Hides teas with this tag"}</span>
              </div>
            );
          }}
        </Live>
      ),
    },
    {
      label: "Removable", notInUse: true,
      render: () => (
        <Live initial={["Sencha", "Oolong"]}>
          {(tags, set) => (
            <div className="chip-row">
              {tags.map((t) => (
                <Badge key={t} onRemove={() => set(tags.filter((x) => x !== t))}>{t}</Badge>
              ))}
            </div>
          )}
        </Live>
      ),
    },
    {
      label: "Solid",
      render: () => <div className="styleguide-row"><Badge variant="solid">On device</Badge></div>,
    },
    {
      label: "Quiet",
      render: () => <div className="styleguide-row"><Badge variant="quiet">Original</Badge><Badge variant="quiet">Made by you</Badge></div>,
    },
    {
      label: "On dark chrome",
      render: () => <div className="styleguide-row dusk bg-dusk-side p-3"><Badge>2 changes</Badge></div>,
    },
  ],
  notes: [
    "solid is amber; quiet has no fill; the default is a sand chip.",
    "The toggle and removable forms (onClick, onRemove, excluded) exist for filters and tags; no screen uses them yet. A toggle is a button inside the badge, with aria-pressed. A removable badge has its own button labelled Remove <text>.",
  ],
} satisfies CatalogueEntry;
