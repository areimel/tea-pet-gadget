import { describe, expect, it } from "vitest";
import { ALLOWED, denyReason, isAllowed, selectFiles } from "../../../scripts/bundle-source.mjs";

// One file for every allowlist entry, so nothing is "missing".
const tracked = ALLOWED.map((a) => (a.endsWith("/") ? `${a}file` : a));

describe("bundle allowlist", () => {
  it("takes the build's inputs and nothing else", () => {
    for (const p of ["platformio.ini", "src/main.cpp", "lib/ui/src/UiTypes.h", "scripts/config/core.py", "pets/sprout/pet.yaml"]) expect(isAllowed(p), p).toBe(true);
    for (const p of ["scripts/tests/test_x.py", "desktop/package.json", "web/package.json", "secrets.yaml", "secrets.example.yaml", "test/stubs/a.h", "src"]) {
      expect(isAllowed(p), p).toBe(false);
    }
    expect(selectFiles([...tracked, "README.md", "scripts/tests/test_a.py"])).toEqual(tracked);
  });
  it("names what must never ship", () => {
    for (const p of ["secrets.yaml", "lib/x/secrets.yaml", "platformio_override.ini", "assets/pack.png", "ui/Assets/a.png", "pets/x/pack.ZIP"]) {
      expect(denyReason(p), p).not.toBeNull();
    }
    expect(denyReason("ui/themes/sprout/button.png")).toBeNull();
  });
  it("fails rather than skipping a forbidden file or a missing input", () => {
    expect(() => selectFiles([...tracked, "lib/x/secrets.yaml"])).toThrow("Refusing to bundle");
    expect(() => selectFiles([...tracked, "title/logos.zip"])).toThrow("logos.zip");
    expect(() => selectFiles(tracked.filter((f) => f !== "teas.yaml"))).toThrow("teas.yaml");
  });
});
