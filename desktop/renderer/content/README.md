# The editing model (`renderer/content`, `renderer/preview`)

Three rules. The file TEXT is the only state: every change is a pure `(text) => text` built with
`shared/yaml`. Nothing is written until Save. The editors hold no limits: the build's checker
reports, and the message appears beside the field (or in the banner).
The edits themselves, and the readers of parsed files, are in `shared/edits` (the command line uses them too).

## A whole editor

```tsx
import { EditorFrame, ItemPicker, useContentDoc, useContract, useItemSelection,
  YamlDropdown, YamlNumberField, YamlTextField } from "../../content";
import { ScreenPreview, useContentArt } from "../../preview";

const COMMANDS = { save: "pets.save", undo: "pets.undo", redo: "pets.redo" };

export default function PetsApp() {
  const selection = useItemSelection("pet");           // teas: skip this, pass "teas" below
  const doc = useContentDoc(selection.selected, COMMANDS); // exactly once per section (teas: picker without selection)
  const art = useContentArt({ doc });                  // the active theme, this pet as edited
  const { contract } = useContract();
  return (
    <EditorFrame title="Pets" doc={doc} commands={COMMANDS}
      picker={<ItemPicker selection={selection} doc={doc} />}>
      <div className="form-grid">
        <YamlTextField doc={doc} path={["name"]} label="Name" />
        <YamlNumberField doc={doc} path={["sprite", "scale"]} label="Size" />
        <YamlDropdown doc={doc} path={["states", "idle", "motion"]} label="Movement" optional
          options={(contract?.petMotions ?? []).map((m) => ({ value: m, label: m }))} />
      </div>
      {art.props && <ScreenPreview {...art.props} screen="timer_home" slots={contract?.slotExamples}
        circle={contract?.circle} bezel />}
    </EditorFrame>
  );
}
```

`doc.save()` is one write at a time (`saver.ts`) and `doc.flush()` resolves once the latest text is
on disk. A screen that saves by itself (Home) passes `{ saveOnLeave: true }`: leaving it or closing
the window then saves first and asks only if that fails.

## What the frame looks like

`EditorFrame` is a `PageHeader` (title, unsaved and check status, Undo, Redo, Save), a cream band
with the `picker` (hidden when the picker draws nothing), the problems as a `Notice`, and then your
children in the scrolling body on the tufts ground. The body has no padding: give your content its
own, with at least 3px around pixel borders. Text straight on the ground is `text-bark` or
`text-muted-strong`.

## Messages after an edit

The checker reads the saved files. Once the text differs from what it read, a message is hidden if
its place has changed, and every message about a list position is hidden once a list may have
shifted (its length changed, or two or more places in it did). The status line then asks for a save.

## Beyond the bound fields

- `YamlNumberField` with `step={5}` has minus and plus buttons (a `Stepper`). There is no minimum
  or maximum.
- Lists and other shapes: `doc.edit((t) => insertItem(t, ["teas"], n, tea))`. It returns false (and
  toasts) when the YAML cannot take the change. A second argument, a merge key, folds edits within
  a second into one undo step (bound fields pass their key path).
- Read `doc.value` (unknown; `valueIn(doc.value, path)`). It may hold anything the file holds:
  never assume a type. It is `undefined` while loading.
- A custom control: `useBoundValue(doc, path)` gives `{value, error, write}`; `useFieldError(path)`
  just claims a path and returns its message. An error below a claimed path (`teas[2].steeps[0]`
  when only `teas[2].steeps` is on screen) lands on that ancestor; unclaimed ones go to the banner.
  A field that is not on screen (another tab, a collapsed row) does not claim its path.
- Pictures: `doc.pickImage("sprites.png")` holds the picked PNG under that name until Save;
  `doc.imageUrl(name)` is its `data:` URL (the CSP forbids `blob:`). Undo after a Save cannot bring
  back a picture that Save overwrote.

## Preview

`ScreenPreview` also takes `hints`, `petState`, `focus`, `scale` (whole number), `safeArea`,
`selected` / `hovered` (element index) and `onPointer({type, x, y, elementIndex})` in canvas pixels.
To drag: on "down" keep the index and the offset from the element's `at`; on "move" edit `at` with
one merge key; "up" ends it. While the YAML is half edited it shows the last good picture.
With `bezel` (and `circle`) the screen is cut round and sits in the gadget's body; `still` stops
the animation. The canvas has no border or padding of its own, because pointer positions are
measured from its rectangle.
`useContentArt({themeId, petId})` shows other items; with no options, the ones in use.
