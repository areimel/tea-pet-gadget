import { copyFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { SITE_PET } from "../src/lib/device";
import { artPaths, FONT_FILE, NOTICE_FONT_FILE } from "../src/lib/theme";

/**
 * Copies the art the site shows into public/device/ (gitignored): the pet's
 * sprites and background, and the active theme's font sheets. Which pet is
 * decided by SITE_PET in src/lib/device.ts; the source file names come from the
 * YAML, and the names in public/device/ are fixed (the components use them).
 */
const out = resolve(process.cwd(), "public/device");
mkdirSync(out, { recursive: true });
const art = artPaths();
copyFileSync(art.sprites, resolve(out, "sprites.png"));
copyFileSync(art.background, resolve(out, "background.png"));
copyFileSync(art.font, resolve(out, FONT_FILE));
copyFileSync(art.noticeFont, resolve(out, NOTICE_FONT_FILE));
console.log(`Copied the ${SITE_PET} sprite sheet and background and the theme fonts to public/device/`);
