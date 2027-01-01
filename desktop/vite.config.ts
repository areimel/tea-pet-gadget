import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { resolve } from "node:path";
import { readFileSync } from "node:fs";
import { brand } from "@tea-pet/brand";
import { projectDefine } from "./scripts/lib/projectConfig.mjs";

const pkg = JSON.parse(readFileSync(resolve(import.meta.dirname, "package.json"), "utf8")) as { version: string; author: string };

export default defineConfig(({ mode }) => ({
  root: resolve(import.meta.dirname, "renderer"),
  base: "./",
  define: {
    ...projectDefine(),
    __APP_VERSION__: JSON.stringify(pkg.version),
    __APP_AUTHOR__: JSON.stringify(pkg.author),
    // false only for `--mode release` (pnpm build:release): the dev-only styleguide screen is left out of packaged builds.
    __STYLEGUIDE__: JSON.stringify(mode !== "release"),
  },
  plugins: [
    // A release build has no styleguide, so Tailwind must not make classes only it uses. Runs before Tailwind.
    mode === "release" && {
      name: "no-styleguide-classes",
      enforce: "pre" as const,
      transform: (code: string, id: string) => (id.endsWith("/renderer/theme/index.css") ? `${code}\n@source not "../apps/styleguide";\n` : undefined),
    },
    tailwindcss(),
    react(),
    // The Content-Security-Policy is a response header set by the main process (shared/csp.ts), not a <meta> tag.
    {
      name: "app-title",
      transformIndexHtml: (html) => html.replace(/<title>.*?<\/title>/, `<title>${brand.name}</title>`),
    },
  ],
  build: {
    outDir: resolve(import.meta.dirname, "dist-renderer"), emptyOutDir: true,
    // The CSP has no data: font-src: never inline font files (small subsets fall under the 4 KB default).
    assetsInlineLimit: (file) => (/\.(woff2?|ttf|otf)$/.test(file) ? false : undefined),
  },
  server: {
    port: Number(process.env.APP_DEV_PORT) || 5173, strictPort: true,
    // This app, the shared packages and the workspace's installed dependencies (fonts load from there) only.
    // Never the repo root: firmware/secrets.yaml is under it.
    fs: { allow: [resolve(import.meta.dirname), resolve(import.meta.dirname, "../packages"), resolve(import.meta.dirname, "../node_modules")] },
  },
  test: { root: resolve(import.meta.dirname), include: ["tests/**/*.test.ts"] },
}));
