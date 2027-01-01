import { Button } from "../../../../components/common/Button";
import { Live } from "../../Live";
import type { CatalogueEntry } from "../../types";

export const entry = {
  id: "button",
  title: "Button",
  family: "actions",
  source: "renderer/components/common/Button.tsx",
  exports: ["Button", "ButtonVariant", "ButtonSize"],
  purpose: "The text button for a command on a screen or in a dialog. Primary (amber, with a darker foot) is the one action a surface asks for; quiet (sand) is every other command; dark (bark) sets one extra action apart; ghost has no fill until pointed at; danger is for a destructive command; link is a text action inside a sentence or a line.",
  useFor: [
    "Commands with a visible label: Save changes, Add snippet, Refresh, Export data.",
    "Leading icon on a command that has a well-known mark: plus, refresh, trash, code.",
    "Destructive commands in settings and dialogs, as variant danger (Reset all data).",
  ],
  notFor: [
    "A single-glyph control with no text: use IconButton, which carries a required label.",
    "A menu of choices or a mode switch: use Segmented or Dropdown.",
    "Navigation or a web link: Button variant link is for an in-text action that runs a command (About, a retry); a plain anchor is for a page.",
  ],
  snippet: "<Button size=\"lg\" onClick={install}>Build and install</Button>\n<Button variant=\"primary\" disabled={invalid || saving} onClick={save}>Save changes</Button>\n<Button variant=\"quiet\" icon=\"plus\" onClick={add}>Add snippet</Button>",
  specimens: [
    {
      label: "Primary",
      render: () => (
        <div className="styleguide-row">
          <Button variant="primary">Save changes</Button>
          <Button variant="primary" disabled>Save changes</Button>
        </div>
      ),
    },
    {
      label: "Quiet",
      render: () => (
        <div className="styleguide-row">
          <Button variant="quiet">Cancel</Button>
          <Button variant="quiet" disabled>Cancel</Button>
        </div>
      ),
    },
    {
      label: "Large primary",
      render: () => (
        <div className="styleguide-row">
          <Button size="lg">Build and install</Button>
          <Button size="lg" disabled>Build and install</Button>
        </div>
      ),
    },
    {
      label: "Dark", notInUse: true,
      render: () => (
        <div className="styleguide-row">
          <Button variant="dark" size="md">Try this steep</Button>
          <Button variant="dark" size="md" disabled>Try this steep</Button>
        </div>
      ),
    },
    {
      label: "Ghost", notInUse: true,
      render: () => <Button variant="ghost">Skip for now</Button>,
    },
    {
      label: "With icon",
      render: () => (
        <div className="styleguide-row">
          <Button variant="primary" icon="plus">Add a snippet</Button>
          <Button variant="quiet" icon="refresh">Refresh</Button>
          <Button variant="quiet" icon="refresh" disabled>Refresh</Button>
        </div>
      ),
    },
    {
      label: "Danger",
      render: () => (
        <div className="styleguide-row">
          <Button variant="danger" icon="trash">Reset all data</Button>
          <Button variant="danger" disabled>Reset all data</Button>
        </div>
      ),
    },
    {
      label: "Link",
      render: () => (
        <p>
          Your links could not be loaded. <Button variant="link">Try again</Button>.
        </p>
      ),
    },
    {
      label: "Clicked, live",
      render: () => (
        <Live initial={0}>
          {(n, set) => <Button variant="quiet" onClick={() => set(n + 1)}>Clicked {n} {n === 1 ? "time" : "times"}</Button>}
        </Live>
      ),
    },
    {
      label: "Pressed",
      notInUse: true,
      render: () => (
        <div className="styleguide-row">
          <Button variant="quiet" aria-pressed="false">Show hidden</Button>
          <Button variant="quiet" aria-pressed="true">Show hidden</Button>
        </div>
      ),
    },
  ],
  notes: [
    "Hover and focus are live: point at a button or press Tab.",
    "Sizes: sm (36, the default), md (40), lg (44). A large primary button is set in the display face.",
    "The frame of a primary or danger button is a 3px shadow that takes no room: leave space around it.",
    "Labels are one to four words and do not wrap; a button never shrinks its text.",
  ],
} satisfies CatalogueEntry;
