import { StatusDot } from "../../../../components/common/StatusDot";
import type { CatalogueEntry } from "../../types";

export const entry = {
  id: "status-dot",
  title: "StatusDot",
  family: "display",
  source: "renderer/components/common/StatusDot.tsx",
  exports: ["StatusDot", "StatusTone"],
  purpose: "A square 8px light and a small bold label that say the state of one thing, such as a build or a theme screen. The tone colours the light; the label is the words that say it.",
  useFor: [
    "The build state on the Build screen: Your firmware is ready (success) or Your content changed since this build (muted).",
    "A theme screen or an install step with a problem: Has a problem in danger, with the name of the screen carrying the words (hideLabel).",
    "A compact row where the light alone shows and the name next to it carries the label (hideLabel).",
  ],
  notFor: [
    "A tag or a filter chip the owner can click: use Badge.",
    "A result of an action (saved, failed): use Toast, which shows a message and can carry Undo.",
    "A count or a number: use a Badge with count, or plain text.",
  ],
  snippet: "{/* status: { tone, label } from the screen's own rule */}\n<StatusDot tone={status.tone}>{status.label}</StatusDot>\n<StatusDot tone=\"danger\" hideLabel>Has a problem</StatusDot>",
  specimens: [
    {
      label: "Accent",
      render: () => <StatusDot tone="accent">Ready to build</StatusDot>,
    },
    {
      label: "Success",
      render: () => <StatusDot tone="success">Your firmware is ready</StatusDot>,
    },
    {
      label: "Muted",
      render: () => <StatusDot tone="muted">Your content changed since this build</StatusDot>,
    },
    {
      label: "Danger",
      render: () => <StatusDot tone="danger">Has a problem</StatusDot>,
    },
    {
      label: "Light only, label hidden",
      render: () => (
        <div className="styleguide-row">
          <StatusDot tone="danger" hideLabel>Has a problem</StatusDot>
          <StatusDot tone="success" hideLabel>Your firmware is ready</StatusDot>
          <span className="hint">The name of the screen carries the words.</span>
        </div>
      ),
    },
    {
      label: "A status beside a row label", wide: true,
      render: () => (
        <div className="styleguide-stack">
          <div className="styleguide-row">
            <span className="label">Build</span>
            <StatusDot tone="success">Your firmware is ready</StatusDot>
          </div>
          <div className="styleguide-row">
            <span className="label">Sprout</span>
            <StatusDot tone="muted">Your content changed since this build</StatusDot>
          </div>
        </div>
      ),
    },
  ],
  notes: [
    "The light and the label colour come from the shared tone classes (tone-accent, tone-success, tone-muted, tone-danger in renderer/theme/helpers.css), which toasts use too.",
    "Each screen decides its own tone and label from its data; the component only draws them.",
  ],
} satisfies CatalogueEntry;
