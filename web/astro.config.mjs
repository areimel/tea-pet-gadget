import { fileURLToPath } from "node:url";
import { defineConfig } from "astro/config";

const path = (relative) => fileURLToPath(new URL(relative, import.meta.url));

export default defineConfig({
  site: process.env.SITE_URL ?? "http://localhost:4321",
  base: process.env.BASE_PATH || "/",
  output: "static",
  // The dev server also serves the shared renderer. Never allow "..": it would serve the firmware's secrets.yaml.
  vite: { server: { fs: { allow: [path("."), path("../packages")] } } },
});
