import { readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

const path = (file: string): string => resolve(__dirname, "..", file);
const read = (file: string): string => readFileSync(path(file), "utf8");
interface Extra { from: string; to: string }
const builder = parse(read("electron-builder.yml")) as {
  productName: string;
  asarUnpack: string[];
  linux: { executableName: string };
  deb: { fpm: string[] };
  win: { extraResources: Extra[] };
  mac: { extraResources: Extra[] };
};
const linux = read("build/tea-pet");
const mac = read("build/mac/tea-pet");
const win = read("build/win/tea-pet.cmd");
const CLI = "app.asar/dist-electron/cli.js";

describe("the tea-pet wrappers match electron-builder.yml", () => {
  it("the .deb installs the wrapper as /usr/bin/tea-pet", () => {
    expect(builder.deb.fpm).toContain("build/tea-pet=/usr/bin/tea-pet");
  });
  it("Linux runs the packaged executable from the product's folder", () => {
    expect(linux).toContain(`app=\${TEA_PET_APP_DIR:-"/opt/${builder.productName}"}`);
    expect(linux).toContain(`exec "$app/${builder.linux.executableName}" "$app/resources/${CLI}" "$@"`);
    expect(linux).toContain("export ELECTRON_RUN_AS_NODE=1");
  });
  it("Windows and macOS ship their wrapper in resources/bin and name the product's program", () => {
    expect(builder.win.extraResources).toContainEqual({ from: "build/win", to: "bin" });
    expect(builder.mac.extraResources).toContainEqual({ from: "build/mac", to: "bin" });
    expect(mac).toContain(`exec "$contents/MacOS/${builder.productName}" "$contents/Resources/${CLI}" "$@"`);
    expect(win).toContain(`"%~dp0..\\..\\${builder.productName}.exe" "%~dp0..\\${CLI.replaceAll("/", "\\")}" %*`);
    expect(win).toContain("set ELECTRON_RUN_AS_NODE=1");
  });
  it("the sh wrappers start with a shebang and are executable", () => {
    for (const [file, text] of [["build/tea-pet", linux], ["build/mac/tea-pet", mac]]) {
      expect(text.startsWith("#!/bin/sh\n"), file).toBe(true);
      // Windows has no executable bit.
      if (process.platform !== "win32") expect(statSync(path(file)).mode & 0o111, file).toBe(0o111);
    }
  });
  it("the bundle the wrappers run is built, and the native packages are unpacked", () => {
    expect(read("scripts/build-electron.mjs")).toMatch(/cli: "cli\/main\.ts"/);
    expect(builder.asarUnpack).toEqual(expect.arrayContaining([
      "node_modules/@serialport/bindings-cpp/**", "node_modules/@napi-rs/canvas*/**",
    ]));
  });
});
