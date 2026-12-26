import { describe, expect, it, vi } from "vitest";
import { createImageCache, pngDataUrl } from "../../renderer/content/imageCache";
import { selectedItem } from "../../renderer/content/items";
import { checkStatus } from "../../renderer/content/statusLine";
import { shownNumber } from "../../renderer/content/values";
import { slugFrom } from "../../shared/edits/slug";
import { switchValue, typedNumber, valueIn, writeValue } from "../../shared/edits/values";
import { isContentSlug, type ContentItem } from "../../shared/ipc/content";
import { parse } from "../../shared/yaml";

const value = (text: string) => { const r = parse(text); return r.ok ? r.value : r; };

describe("values", () => {
  it("stores numbers as numbers and anything else as typed", () => {
    expect([typedNumber("80"), typedNumber("-1.5"), typedNumber("1.")]).toEqual([80, -1.5, 1]);
    for (const typed of ["", "-", "abc", "1e3", "80C", "0x10"]) expect(typedNumber(typed)).toBe(typed);
    expect(shownNumber({ typed: "1.", stored: 1 }, 1)).toBe("1.");
    expect(shownNumber({ typed: "1.", stored: 1 }, 2)).toBe("2");
  });
  it("sets, adds and removes a key, keeping comments", () => {
    const text = "a:\n  b: 1  # keep\n";
    expect(writeValue(text, ["a", "b"], "x")).toBe("a:\n  b: x  # keep\n");
    expect(value(writeValue(text, ["a", "c"], 2))).toEqual({ a: { b: 1, c: 2 } });
    expect(value(writeValue("a:\n  b: 1\n  c: 2\n", ["a", "c"], "", true))).toEqual({ a: { b: 1 } });
    expect(writeValue(text, ["a", "z"], "", true)).toBe(text);
    expect(valueIn(value(text), ["a", "b"])).toBe(1);
    expect(valueIn(value(text), ["a", "toString"])).toBeUndefined();
  });
});

describe("switchValue", () => {
  it("leaves an optional field out when off", () => {
    expect([switchValue(true, true), switchValue(false, true), switchValue(false)]).toEqual([true, "", false]);
  });
});

describe("items", () => {
  it("makes folder names the contract accepts", () => {
    expect(slugFrom("My Cow 2!")).toBe("my_cow_2");
    expect(slugFrom("  123 ")).toBe("");
    expect(isContentSlug(slugFrom("x".repeat(200)))).toBe(true);
  });
  it("keeps the chosen item, else the one in use", () => {
    const item = (id: ContentItem["id"], active: boolean) => ({ id, active }) as ContentItem;
    const list = [item("pet:a", false), item("pet:b", true)];
    expect(selectedItem(list, "pet:a")?.id).toBe("pet:a");
    expect(selectedItem(list, "pet:gone")?.id).toBe("pet:b");
    expect(selectedItem([], null)).toBeNull();
  });
});

describe("checkStatus", () => {
  const base = { validation: null, checking: false, checkError: null, dirty: false, sinceCheck: null };
  it("treats missing build tools as a calm note", () => {
    const s = checkStatus({ ...base, validation: { ok: false, errors: [], warnings: [], ran: false } });
    expect([s.tone, s.text]).toEqual(["muted", "Checking needs the build tools: set them up in the Build section"]);
  });
  it("counts problems", () => {
    const error = { file: "f", contentId: null, keyPath: "", message: "m" };
    expect(checkStatus({ ...base, validation: { ok: false, errors: [error], warnings: [], ran: true } }).text).toBe("1 problem");
  });
});

describe("imageCache", () => {
  it("reads once, keeps the old picture while reading again", async () => {
    let byte = 1;
    const read = vi.fn(async () => new Uint8Array([byte]));
    const cache = createImageCache(read);
    const heard = vi.fn();
    cache.subscribe(heard);
    expect(cache.get("pet:a", "a.png")).toBeUndefined();
    cache.get("pet:a", "a.png");
    await vi.waitFor(() => expect(heard).toHaveBeenCalled());
    expect(cache.get("pet:a", "a.png")).toBe(pngDataUrl(new Uint8Array([1])));
    byte = 2;
    cache.invalidate();
    expect(cache.get("pet:a", "a.png")).toBe(pngDataUrl(new Uint8Array([1])));
    await vi.waitFor(() => expect(cache.get("pet:a", "a.png")).toBe(pngDataUrl(new Uint8Array([2]))));
    expect(read).toHaveBeenCalledTimes(2);
    expect(cache.get("pet:a", "../a.png")).toBeUndefined();
  });
});
