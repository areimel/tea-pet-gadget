import { copyFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { FIRMWARE_ROOT, SITE_PET } from "../src/lib/device";
import { fontSheetPaths, FONT_FILE, NOTICE_FONT_FILE } from "../src/lib/theme";

/**
 * Copies the art the site shows into public/device/ (gitignored): the pet's
 * sprites and background, and the active theme's font sheets. Which pet is
 * decided by SITE_PET in src/lib/device.ts; nothing else names the art files.
 */
const out = resolve(process.cwd(), "public/device");
mkdirSync(out, { recursive: true });
for (const file of ["sprites.png", "background.png"]) {
  copyFileSync(resolve(FIRMWARE_ROOT, "pets", SITE_PET, file), resolve(out, file));
}
const sheets = fontSheetPaths();
copyFileSync(sheets.font, resolve(out, FONT_FILE));
copyFileSync(sheets.notice, resolve(out, NOTICE_FONT_FILE));
console.log(`Copied the ${SITE_PET} sprite sheet and background and the theme fonts to public/device/`);
