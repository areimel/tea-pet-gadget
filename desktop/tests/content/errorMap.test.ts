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
    expect(banner).toEqual(["too many", "whole file", "odd path", "In pets/sprout/pet.yaml: too big", "boom", "In font.yaml: in another file"]);
  });
  it("joins two messages for one field and copes with no result", () => {
    expect(mapErrors(result(err("teas[0].name", "A"), err("teas[0].name", "B")), "teas", present).byField.get("teas[0].name")).toBe("A\nB");
    expect(mapErrors(null, "teas", present).banner).toEqual([]);
  });
});
