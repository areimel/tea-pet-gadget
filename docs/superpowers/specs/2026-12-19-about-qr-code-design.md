# About page: QR code to the website

Approved by the owner 2026-12-19.

## Context

The gadget has no way to point someone at its website. The owner asked for an About view with a QR code that opens it on a phone.

Owner's decisions:
- **Position:** the view is second in About (one press of B). The order becomes About, Website, Update, Memory, Parts, Health, Test (`1/7` to `7/7`).
- **Target:** the code opens the home page, `https://areimel.github.io/tea-pet-gadget`. GitHub Pages redirects to the trailing-slash form (checked, 301).
- **Configuration:** the address is a new `project.website` key in `config.yaml`.

## Design

```
        2/7
      WEBSITE          title, in the small text style
   +-----------+
   |  QR code  |       111x111 canvas px, white quiet zone included
   +-----------+
   A+B: Main Menu      existing notice; B label NEXT, no A label
```

- **Theme:** new screen `about_website`, appended to the contract so it is the sixteenth. The `website` slot holds the address. The theme places the code with a new element type, `qr`, which has `at` (top-left), `size` (one integer, the side in canvas pixels, white border included) and `bind`. The code is always black on white, so it reads on any theme.
- **Drawing:** M5GFX's built-in `canvas.qrcode()`. No new dependency, and the theme still owns position and size.
- **Constant text:** the address is longer than the 24-byte text the renderer remembers, so the renderer keeps the slot's pointer for a `qr` element instead of copying it. The slot's text must therefore never change. The docs state this rule.
- **Size:** the address is 40 characters, which gives a version 3 code of 29 modules. At 3 canvas px per module plus a 4-module quiet zone on each side, that is (29 + 8) × 3 = 111 px. The code sits at `[61, 71]`, so it runs from row 71 to 181: under the title and above the notice (which starts at row 182).
- **Title:** `WEBSITE` is set at scale 1, not the scale 2 of the other views' titles: at seven characters the large style would touch button A's label.
- **Limit:** `project.website` must be `https://`, have no trailing slash and be at most 53 characters, the most a version 3 code holds. Above that the modules would shrink below 3 px.
- **Layout checks:** the build rejects a `qr` element that leaves the visible circle or overlaps a button label or the notice.

## Approaches considered

1. *`qr` element drawn by M5GFX* (chosen): no new dependency, and the code is generated on the device from the configured address.
2. *A committed PNG sprite:* it duplicates the URL and goes stale when the address changes.
3. *Generating the code in Python at build time:* needs a new library in the PlatformIO Python environment.
