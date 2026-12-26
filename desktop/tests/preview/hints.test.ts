import { describe, expect, it } from "vitest";
import { filler, previewHints, SHORT_HINTS } from "../../shared/preview/hintsModel";

describe("sample hints", () => {
  it("fills the contract's longest words, else short ones", () => {
    const limits = { maxLabelChars: 7, maxNoticeChars: 25, noticeLines: 2 };
    const long = previewHints(limits, true);
    expect([long.a.length, long.notice.length, long.notice[0]?.length]).toEqual([7, 2, 25]);
    expect(filler(40).length).toBe(40);
    expect(previewHints(limits, false)).toBe(SHORT_HINTS);
    expect(previewHints(null, true)).toBe(SHORT_HINTS);
  });
});
