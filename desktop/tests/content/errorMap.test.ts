import { describe, expect, it } from "vitest";
import type { ValidationError, ValidationResult } from "../../shared/ipc/content";
import { errorsFor, mapErrors } from "../../renderer/content/errorMap";

const err = (keyPath: string, message: string, extra: Partial<ValidationError> = {}): ValidationError =>
  ({ file: "teas.yaml", contentId: "teas", keyPath, message, ...extra });
const result = (...errors: ValidationError[]): ValidationResult => ({ ok: false, errors, warnings: [], ran: true });
const present = new Set(["teas[0].name", "teas[1].steeps"]);

describe("errorMap", () => {
  it("places a message on its field, else the nearest ancestor on screen", () => {
    const found = errorsFor(result(err("teas[0].name", "A"), err("teas[1].steeps[3]", "B")), "teas", present);
    expect(found.fieldError(["teas", 0, "name"])).toBe("A");
    expect(found.fieldError(["teas", 1, "steeps"])).toBe("B");
    expect(found.banner).toEqual([]);
  });
  it("sends the rest to the banner, naming other files", () => {
    const { banner, byField } = mapErrors(result(
      err("teas", "too many"),
      err("", "whole file"),
      err("a..b", "odd path"),
      err("sprite.scale", "too big", { file: "pets/sprout/pet.yaml", contentId: "pet:sprout" }),
      err("", "boom", { file: "", contentId: null }),
      err("teas[0].name", "in another file", { file: "font.yaml" }),
    ), "teas", present, "teas.yaml");
    expect(byField.size).toBe(0);
    expect(banner).toEqual([
      "At teas: too many", "whole file", "At a..b: odd path",
      "In pets/sprout/pet.yaml at sprite.scale: too big", "boom", "In font.yaml at teas[0].name: in another file",
    ]);
  });
  it("names another file without a place, and leaves out what changed since the check", () => {
    const other = err("", "bad", { file: "font.yaml" });
    const all = result(err("teas[0].name", "A"), err("teas[1].steeps", "B"), err("teas", "C"), other);
    const edited = mapErrors(all, "teas", present, "teas.yaml", { changed: [["teas", 0, "name"]], moved: false });
    expect([...edited.byField.keys()]).toEqual(["teas[1].steeps"]);
    expect(edited.banner).toEqual(["At teas: C", "In font.yaml: bad"]);
    const moved = mapErrors(all, "teas", present, "teas.yaml", { changed: [["teas"]], moved: true });
    expect([moved.byField.size, moved.banner]).toEqual([0, ["In font.yaml: bad"]]);
  });
  it("joins two messages for one field and copes with no result", () => {
    expect(mapErrors(result(err("teas[0].name", "A"), err("teas[0].name", "B")), "teas", present).byField.get("teas[0].name")).toBe("A\nB");
    expect(mapErrors(null, "teas", present).banner).toEqual([]);
  });
});
