// project.website in firmware/config.yaml (checked by desktop/tests/brand.test.ts).
const WEBSITE = "https://areimel.github.io/tea-pet-gadget";

export const brand = {
  name: "Tea Pet Studio",               // window title, About, home heading
  tagline: "Install and edit your Tea Pet Gadget's firmware",
  packageName: "tea-pet-studio",        // package.json "name", .deb name, executable, userData folder
  appId: "io.github.areimel.teapetstudio", // electron-builder appId, Windows AppUserModelId
  scheme: "tea-pet-studio",             // deep links: tea-pet-studio://open/teas
  envPrefix: "APP",                     // APP_CAPTURE, APP_LOG_LEVEL, APP_WINDOW_BOUNDS
  repo: "areimel/tea-pet-gadget",       // GitHub owner/name: the updater reads its releases (links.source must match)
  author: "Alec Reimel",
  // The code is MIT; the art is not (CREDITS.md at the repo root).
  copyright: "Copyright © Alec Reimel. Code under the MIT licence; Sprout Lands art by Cup Nooble is non-commercial (see CREDITS.md).",
  links: {
    website: WEBSITE,
    cli: `${WEBSITE}/cli/`,                                // the command line page of the website
    issues: "https://github.com/areimel/tea-pet-gadget/issues",
    source: "https://github.com/areimel/tea-pet-gadget",
    releases: "https://github.com/areimel/tea-pet-gadget/releases",
  },
  defaultTheme: "blueprint",
  defaultMode: "system",
} as const;

export type LinkKey = keyof typeof brand.links;

/** Release tags: the desktop app's are `desktop-vX.Y.Z` (desktop/docs/guides/updates.md), the firmware's `vX.Y.Z`. */
export const APP_TAG_PREFIX = "desktop-v";
export const FIRMWARE_TAG_PREFIX = "v";
