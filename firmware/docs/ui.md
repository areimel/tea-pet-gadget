# UI themes

Everything about how the screens look is data. A theme is a folder under
`ui/themes/`; its `theme.yaml` says where every piece of text, button and image
goes on every screen. You can re-skin the device without touching C++ or Python.
The build validates the theme and fails with the path of the mistake. How the
screen looks on the device is a pending check ([TODO.md](../../TODO.md)): the
code compiles and the host tests pass, which is not an observation.

The desktop app can edit a theme's colours, text styles, positions and words
([desktop-app.md](../../docs/desktop-app.md)); it cannot add elements or change pictures.

Paths here are relative to `firmware/`, except root folders such as `.venv/`
and `web/`. Commands run from the repository root.

## What a theme is

```text
ui/themes/<id>/
  theme.yaml    colours, text styles, sprites, the global layout and the sixteen screens
  font.yaml     bitmap font description (cell size, grid, characters)
  font.png      the font sheet
  font_small.*  optional second font, for the notice (named by layout.notice.font)
  *.png         sprite images named in theme.yaml (PNG with transparency)
  CREDITS.md    where the art came from (keep it current)
```

`<id>` is lowercase letters, digits and `_`, starting with a letter. Every
folder under `ui/themes/` must hold a `theme.yaml`, and all themes are
validated on every build, active or not. The shipped theme is `sprout`
([../ui/themes/sprout/theme.yaml](../ui/themes/sprout/theme.yaml), which is also
the best example).

## Select or add a theme

- Select: `ui.theme` in `config.yaml` (see [configuration.md](configuration.md)).
  Omitted, the first folder in sorted order is used. An unknown id fails with
  `ui.theme: unknown theme 'x'; available: ...`.
- Add: copy `ui/themes/sprout/` to `ui/themes/<new_id>/`, edit the copy, set
  `ui.theme: <new_id>`, rebuild. No C++ or Python change.
- Keep art credits in the folder's `CREDITS.md` and in `CREDITS.md` at the
  repo root when you add art. Only use art whose licence allows it.

## theme.yaml

Top-level keys: `name`, `colors`, `styles`, `layout`, `screens` are required; `sprites`
is optional. Unknown keys are errors, at every level.

| Key | Rule |
|---|---|
| `name` | 1 to 16 printable ASCII characters; shown to the user |
| `colors` | Mapping of name to `"#rrggbb"` (quoted). At least one. Names are lowercase identifiers (`a-z`, `0-9`, `_`) |
| `styles` | Mapping of name to a text style (below). Names are identifiers |
| `sprites` | Mapping of name to an image (below). Names are identifiers |
| `layout` | The global layout every screen shares (see [Global layout](#global-layout)) |
| `screens` | One entry for each of the sixteen screens in [Screens](#screens); a missing or extra screen is an error |

**Style:** `color` (required, a colour name); `outline` (a colour name, drawn
`scale` pixels wide on every side; optional); `scale` (integer 1 to 4, default 1).

**Sprite:** `file` (required; a PNG in the theme folder, at most 255x255, with
transparency: alpha under 128 is transparent, and at most 255 other colours);
`slice: [left, top, right, bottom]` (optional, each 0 to 64). With a slice the
sprite is a nine-slice: the four borders keep their size and the rest is tiled,
so one image fits any button size. The borders must fit inside the image.

**Screen:** `background` (required: `pet`, meaning the active pet's background
image, or a colour name) and `elements` (required: a list of at most 16,
drawn in order, later ones on top).

### Global layout

`layout` is what every screen has in common, like the layout file of a website.
It is drawn over each screen's elements:

- a **label** beside each physical button (A upper left, B upper right), bent
  along the rim, saying what a single press does now;
- a **notice** near the bottom, up to two lines, for the double-click and hold
  actions: `Double-Click A: Skip`, `Hold B: End Session`. The app adds
  `A+B: Main Menu` as the last line; it is left out when the other two take
  both lines (Timer home and steeping).

The theme says where they are and how they look. The words come from the
firmware page, because they change with its state (`PAUSE` becomes `RESUME`). A
button that does nothing gets no label, and a screen with no extra actions has
no notice.

| Key | Rule |
|---|---|
| `buttons.radius` | Distance from the screen centre to the bottom of the letters, canvas pixels. The letters and their outline must stay inside the visible circle |
| `buttons.chars` | Widest label reserved, in characters; at least what the firmware may supply (`MAX_LABEL_CHARS` in `ui_contract.py`) |
| `buttons.a`, `buttons.b` | `angle`: centre of the label in degrees clockwise from 12 o'clock (negative is left); `style`: a style of scale 1 |
| `notice.at`, `notice.style` | Like a centred text element, for the first line |
| `notice.line_height` | Distance from the first line to the second |
| `notice.chars` | Widest line reserved; at least `MAX_NOTICE_CHARS`, at most 30 |
| `notice.font` | Optional: a font description in the theme folder, with the keys of `font.yaml`. Without it the notice uses `font.yaml` |

A font whose `rows` include lowercase letters shows them; one without draws
lowercase text in capitals.

Text, buttons and QR codes of any screen must keep clear of both labels and both
notice lines, even on a screen that shows none at the moment; the build names the
element that does not. Pets and sprites may overlap them.

### Elements

Every element has `type` and the keys below; a key from another type is an
error. Coordinates are canvas pixels on the 234x234 canvas (each is 2x2 panel
pixels), written `[x, y]`, each in -1000 to 1000.

| Type | Required keys | Optional keys |
|---|---|---|
| `text` | `at`, `style`, and exactly one of `text` or `bind` | `align`, `chars` |
| `pet` | `at` | `scale` |
| `sprite` | `at`, `sprite` | `scale` |
| `button` | `at`, `size`, `label`, `style`, `sprite`, `focus_sprite`, `action` | none |
| `qr` | `at`, `size`, `bind` | none |

- `text`: `text: "LITERAL"` is 1 to 20 printable ASCII characters, each one the
  font has (lowercase is fine: `font.yaml` has none, so it shows as capitals). `bind: <slot>` shows a
  slot's text and needs `chars`, 1 to 20, the widest text the slot will show;
  `chars` is not allowed with a literal. `align` is `left` (default), `center` or
  `right`: `at` x is the left edge, the centre or the right edge, and `at` y is
  the top of the letters.
- `pet`: `at` is the bottom-centre of the pet; `scale` is 1 to 7, omitted for
  the pet's own scale from `pet.yaml`. Every pet under `pets/` must fit on the
  canvas there, or the build names the pet that does not.
- `sprite`: `at` is the top-left; `scale` is 1 to 4, default 1. It must lie on
  the canvas.
- `button`: `at` is the top-left, `size` is `[w, h]` (each 1 to 234) and must be
  at least the border sizes of both sprites (`left + right`, `top + bottom`).
  `sprite` is the normal look, `focus_sprite` the one drawn while it is
  selected. `label` follows the literal rules and is centred in the button.
  `action` is one of the [actions](#actions).
- `qr`: `at` is the top-left; `size` is one integer, the side in canvas pixels,
  white border included. `bind` names a slot whose text is encoded as a QR code;
  that text must be constant, because the firmware keeps the slot's pointer
  instead of a copy. The code is always black on white, whatever the theme, and
  must lie inside the visible circle.

### Sizes and the visible circle

A text element's rectangle is worked out at build time from its characters:
width is `chars * (cell_w + 1) * scale - scale`, height `cell_h * scale`
(for a literal, `chars` is its length), and an outline adds `scale` on each
side. With the shipped font (8x14 cells) that is `n * 9 * s - s` by `14 * s`.
The reserved width is why changing text never moves other things.

The screen is a circle with centre (117, 117) and radius 116 canvas pixels. Text,
button and QR code rectangles must lie wholly inside it (all four corners within
the radius); pets and sprites must lie on the 234x234 canvas. The backgrounds may
fill the whole canvas. See [rendering.md](rendering.md) for the safe area.

The title cards shown at start are drawn with this same element grammar, in
`title-sequence.yaml` (text as a literal only, no buttons or QR codes). See
[title-sequence.md](title-sequence.md).

## Screens

The firmware has these sixteen, in this order. A theme must define each.

| Screen | Shown when |
|---|---|
| `menu` | Start Menu: Timer, Demo, About |
| `timer_home` | Timer page with no session: the pet, the selected tea and the `mute` line |
| `tea_picker` | One tea per view |
| `steeping` | A steep counting down or paused |
| `steep_done` | A steep finished, until dismissed |
| `between` | Waiting to start the next steep |
| `session_done` | After the last steep |
| `demo` | Demo page: the animation browser |
| `about` | About page, first view: project, version, art credit, battery and WiFi |
| `updating` | A firmware install is in progress: a wireless upload or a site update. Shows the `progress` line |
| `about_memory` | About page, fourth view: memory used and fitted |
| `about_parts` | About page, fifth view: chip, screen and the sensor check |
| `about_health` | About page, sixth view: uptime, lowest memory, battery voltage and reset reason |
| `about_test` | About page, last (seventh) view: the hardware self-test |
| `about_update` | About page, third view: installed and new version; A checks, Double-Click A installs when a newer release is known |
| `about_website` | About page, second view: a QR code of the project website (`website` slot) |

### Slots

What `bind` may name and which page fills it (a page shows `""` for slots it
does not own). Slot text is at most 20 characters, except `website`, which is for a `qr` element.

| Slot | Text | Supplied by |
|---|---|---|
| `pet_name` | active pet's name | no page supplies it yet |
| `tea_name` | tea name | timer, tea picker |
| `tea_temp` | e.g. `95C` | timer, tea picker |
| `tea_steeps` | e.g. `7 STEEPS` | tea picker |
| `tea_index` | e.g. `2/6` | tea picker |
| `steep` | e.g. `STEEP 2/6` (on `between`, the next steep) | timer |
| `time_left` | e.g. `0:25` | timer |
| `next_time` | next steep's length, e.g. `0:30` | timer |
| `status` | `PAUSED` while a steep is paused, or on About's Test view the last test run or touch (`TOUCH`) | timer, about |
| `anim_name` | animation shown on Demo | demo |
| `anim_index` | e.g. `3/7` | demo |
| `project` | project name from `config.yaml` | about |
| `version` | firmware version | about |
| `website` | project website address from `config.yaml` (`project.website`); constant, shown as a QR code | about |
| `battery` | e.g. `BATTERY 87` or `NO BATTERY` | about |
| `wifi` | IP address, `CONNECTING`, `NO WIFI` or `WIFI OFF` | about |
| `mute` | `MUTED` while the sound is off, else empty | timer |
| `about_index` | position in the About views, e.g. `2/7` | about |
| `ram` | internal memory used of total, e.g. `92K OF 341K` | about |
| `psram` | extra memory used of total, e.g. `0.2M OF 8.0M`; `NONE` without PSRAM | about |
| `app` | size of the running image of its partition, e.g. `1.3M OF 6.2M` | about |
| `flash` | fitted flash, e.g. `16M FITTED` | about |
| `chip` | chip and CPU clock, e.g. `ESP32-S3 240MHZ` | about |
| `screen` | panel size, e.g. `466X466` | about |
| `touch` | touch chip, listed and not checked, e.g. `CST820` | about |
| `motion` | motion sensor and whether it answers: `BMI270 OK` or `NOT FOUND` | about |
| `clock` | clock chip and whether it answers: `RX8130 OK` or `NOT FOUND` | about |
| `microphone` | microphone codec, listed and not checked, e.g. `ES8311` | about |
| `uptime` | time since boot, e.g. `4:12:09` or `1D 04:12` | about |
| `ram_low` | least free internal memory since boot, e.g. `240K` | about |
| `ram_block` | largest free internal block, e.g. `200K` | about |
| `stack` | least free stack of the loop task, e.g. `5.1K` | about |
| `volts` | battery voltage, e.g. `4.12V`; `NONE` when it cannot be read | about |
| `reset` | why the chip last started, e.g. `POWER ON` | about |
| `update_hint` | the new version on the Start Menu, e.g. `UPDATE v0.1.1`; empty when none is known | menu |
| `update_new` | the release on offer, e.g. `NEW v0.1.1`; empty when none | about |
| `update_status` | the state of the check or install: checking, up to date, no WiFi, battery low, failed | about |
| `progress` | install progress, used of total, e.g. `0.6M OF 1.3M`; shown on `updating` | the install (not a page) |

### Actions

What a `button` may send. The app maps them to pages when the current page does
not handle them itself.

| Action | Effect |
|---|---|
| `open_timer` | Go to the Timer page |
| `open_demo` | Go to the Demo page |
| `open_about` | Go to the About page |
| `back` | Go to the Start Menu |

Buttons take focus in element order, wrapping; the first one starts focused. On
a screen with buttons, B moves the focus, A opens the focused button and a tap
opens the button under the finger. On the device these are pending checks.

The timer pages add their own controls. On the timer home screen (no session),
B opens the tea picker and double-click A toggles mute; the choice is saved and
shows as `MUTED` on the `mute` slot. Mute silences the speaker only. On the
running timer, A pauses or resumes, double-click A skips the steep, and A
dismisses the alert once it rings.

Two controls are the same on every page and handled by the app, not the page.
A+B goes to the Start Menu, and a running tea session ends at once. Holding B
goes back one level. Hold A is reserved for the planned pet picker. B has no
double-click: two quick clicks are two steps.

## Idle, dimming and the pet

After `idle.timeout_s` with no button press or touch, the screen dims to
`idle.dim_brightness` (both in `config.yaml`, see [configuration.md](configuration.md)).
A page keeps the screen bright while it reports `busy()`: on the timer, while a
steep runs or is paused, and while the alert rings. The press or touch that
wakes the screen is not passed on to the page. On the timer pages the pet
sleeps while dimmed and nothing runs; the `sleeping` state in `pet.yaml`
decides how it looks.

The pet's state comes from the timer, and `states` in `pets/<id>/pet.yaml` maps
each state to an animation and a motion (`none`, `hop` or `pace`). A motion moves
the whole pet element by a few canvas pixels on top of its animation; the theme
still places the pet at rest. Undefined states use the `idle` entry. Emote
bubbles and touch on the pet are not built.

These behaviours are host-tested at the logic level and not yet observed on the
device ([TODO.md](../../TODO.md)).

## Worked example

Move the About button of the Start Menu down 8 pixels and make all text a
dark green. In `ui/themes/sprout/theme.yaml`:

```yaml
colors:
  ink: "#1d3b2a"            # was "#4a352a"; every style that uses `ink` follows
  cream: "#f6f0d8"
screens:
  menu:
    elements:
      # ... the other elements unchanged ...
      - { type: button, at: [67, 148], size: [100, 26], label: "ABOUT", style: label,
          sprite: button, focus_sprite: button_focus, action: open_about }   # y was 140
```

Moving it further (say to y 200) fails the build, because the button would
leave the visible circle. To point a style at another colour, change its `color`
or `outline` to another colour name.

## Build errors

A mistake stops the build with the file and key path. Real examples:

```text
Invalid ui/themes/sprout/theme.yaml: screens.menu.elements[1].at: button at (5, 76) size 100x26 is not inside the visible circle (centre 117, 117; radius 116)
Invalid ui/themes/sprout/theme.yaml: screens.menu.elements[1].style: unknown style 'lable'; defined: text, title, big, label
```

Others: a missing screen (`screens: missing screens [...]`), an unknown slot or
action (the message lists the valid names), a missing PNG, a slice that does not
fit, or a button smaller than its sprite's borders.

## How the firmware uses a theme

1. `scripts/config/ui_contract.py` lists the screens, slots and actions. The
   build emits them as the enums `Ui::Screen`, `Ui::Slot` and `Ui::Action` in
   `generated_assets.h`, so firmware and validation share one list.
2. `scripts/config/ui_theme.py`, `ui_elements.py`, `ui_layout.py` and `ui_emit.py` validate each
   theme and write it as constants of the types in `lib/ui/src/UiTypes.h`
   (`Assets::THEMES`, `Assets::ACTIVE_THEME`). Positions, colours and
   rectangles are already worked out; the firmware parses no YAML or PNG.
   `scripts/config/title.py` does the same for `title-sequence.yaml`, reusing
   these validators, and writes the cards as `Assets::TITLE_THEME`.
3. `UiRenderer` (`lib/display`) draws any screen from that data and redraws
   only the rectangles that changed. It has no layout of its own.
4. A page (`src/screens/`) names the screen it wants, answers `slotText(slot)`
   for the slots it owns, says what its buttons do in `hints()` and reacts to
   input. See [modules.md](modules.md).

Adding a new screen, slot or action is a firmware change: add it to
`ui_contract.py` (append, because the order is the numbering), update every
theme (screens) or add a page that supplies it (slots, actions), and handle the
action in a page or in `src/App.cpp`.
