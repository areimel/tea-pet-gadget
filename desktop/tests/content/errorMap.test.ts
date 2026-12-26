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
    expect([found.banner, found.elsewhere]).toEqual([[], []]);
  });
  it("puts this item's other messages in the banner, keeping the raw place as a detail", () => {
    const { banner, byField, elsewhere } = mapErrors(result(
      err("teas", "too many"),
      err("", "whole file"),
      err("a..b", "odd path"),
      err("", "boom", { file: "", contentId: null }),
      err("teas[0].name", "in another file", { file: "font.yaml" }),
    ), "teas", present, "teas.yaml");
    expect([byField.size, elsewhere]).toEqual([0, []]);
    expect(banner).toEqual([
      { text: "too many", detail: "teas.yaml at teas" }, { text: "whole file", detail: "teas.yaml" },
      { text: "odd path", detail: "teas.yaml at a..b" }, { text: "boom", detail: null },
      { text: "In font.yaml: in another file", detail: "font.yaml at teas[0].name" },
    ]);
  });
  it("counts each other item once, whatever and however many its messages are", () => {
    const pet = { file: "pets/sprout/pet.yaml", contentId: "pet:sprout" as const };
    const theme = { file: "ui/themes/sprout/theme.yaml", contentId: "theme:sprout" as const };
    const found = mapErrors(result(err("sprite.scale", "a", pet), err("name", "b", pet), err("screens", "c", theme)), "teas", present, "teas.yaml");
    expect([found.banner, found.elsewhere]).toEqual([[], ["pet:sprout", "theme:sprout"]]);
  });
  it("names another file of the item, and leaves out what changed since the check", () => {
    const other = err("", "bad", { file: "font.yaml" });
    const all = result(err("teas[0].name", "A"), err("teas[1].steeps", "B"), err("teas", "C"), other);
    const edited = mapErrors(all, "teas", present, "teas.yaml", { changed: [["teas", 0, "name"]], moved: false });
    expect([...edited.byField.keys()]).toEqual(["teas[1].steeps"]);
    expect(edited.banner.map((l) => l.text)).toEqual(["C", "In font.yaml: bad"]);
    const moved = mapErrors(all, "teas", present, "teas.yaml", { changed: [["teas"]], moved: true });
    expect([moved.byField.size, moved.banner.map((l) => l.text)]).toEqual([0, ["In font.yaml: bad"]]);
  });
  it("joins two messages for one field and copes with no result", () => {
    expect(mapErrors(result(err("teas[0].name", "A"), err("teas[0].name", "B")), "teas", present).byField.get("teas[0].name")).toBe("A\nB");
    expect(mapErrors(null, "teas", present).banner).toEqual([]);
  });
});
