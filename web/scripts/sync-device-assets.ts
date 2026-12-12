import { copyFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { REPO_ROOT, SITE_PET } from "../src/lib/device";

/**
 * Copies the pet art the site shows into public/device/ (gitignored). Which pet
 * is decided by SITE_PET in src/lib/device.ts; nothing else names the art files.
 */
const out = resolve(process.cwd(), "public/device");
mkdirSync(out, { recursive: true });
for (const file of ["sprites.png", "background.png"]) {
  copyFileSync(resolve(REPO_ROOT, "pets", SITE_PET, file), resolve(out, file));
}
console.log(`Copied the ${SITE_PET} sprite sheet and background to public/device/`);
