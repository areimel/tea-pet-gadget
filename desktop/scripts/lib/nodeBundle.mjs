// How the Node side is bundled: the app's main process, preload and `tea-pet`, and the docs generator.
import { projectDefine } from "./projectConfig.mjs";

export const nodeBundle = (version) => ({
  bundle: true,
  platform: "node",
  format: "cjs",
  target: "node22",
  external: ["electron", "serialport", "@serialport/*", "@napi-rs/canvas"],
  define: { ...projectDefine(), __APP_VERSION__: JSON.stringify(version) },
});
