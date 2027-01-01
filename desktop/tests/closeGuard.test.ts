import { describe, expect, it } from "vitest";
import { INSTALL_HOLD } from "../renderer/apps/device/deviceView";
import { askToClose, askToLeave, closeQuestions, createCloseGuard } from "../renderer/shell/closeGuard";

describe("close guard", () => {
  it("asks nothing when there is nothing to lose", () => {
    expect(closeQuestions(null, null)).toEqual([]);
  });

  it("keeps a hold while the sheet's guard comes and goes", () => {
    const sent: (string | null)[] = [];
    const guard = createCloseGuard((m) => sent.push(m));
    guard.setHold(INSTALL_HOLD);
    guard.setSheet("Unsaved");
    guard.setSheet(null);
    expect(sent).toEqual([INSTALL_HOLD.message, INSTALL_HOLD.message, INSTALL_HOLD.message]);
    expect(guard.questions().map((q) => q.confirmLabel)).toEqual(["Quit anyway"]);
    guard.setSheet("Unsaved");
    guard.setHold(null);
    expect(sent.at(-1)).toBe("Unsaved");
    guard.setSheet(null);
    expect(sent.at(-1)).toBeNull();
  });

  it("saves before leaving or closing where it can, and asks only when that fails", async () => {
    const asked: string[] = [];
    const confirm = async (o: { title: string }) => { asked.push(o.title); return false; };
    expect(await askToLeave("Unsaved", async () => true, confirm)).toBe(true);
    expect(asked).toEqual([]);
    expect(await askToLeave("Unsaved", async () => false, confirm)).toBe(false);
    expect(await askToLeave("Unsaved", undefined, confirm)).toBe(false);
    expect(asked).toHaveLength(2);

    const guard = createCloseGuard(() => {});
    guard.setSheet("Unsaved", async () => true);
    expect(await guard.closing()).toEqual([]);
    guard.setHold(INSTALL_HOLD);
    expect((await guard.closing()).map((q) => q.confirmLabel)).toEqual(["Quit anyway"]);
    guard.setHold(null);
    guard.setSheet("Unsaved", async () => { throw new Error("disk"); });
    expect((await guard.closing()).map((q) => q.confirmLabel)).toEqual(["Close anyway"]);
    guard.setSheet("Unsaved");
    expect(await guard.closing()).toHaveLength(1);
  });

  it("asks about the install first and stops at the first no", async () => {
    const asked: string[] = [];
    const answer = (yes: boolean) => async (o: { title: string }) => { asked.push(o.title); return yes; };
    const questions = closeQuestions("Unsaved", INSTALL_HOLD);
    expect(await askToClose(questions, answer(false))).toBe(false);
    expect(asked).toEqual([INSTALL_HOLD.title]);
    expect(await askToClose(questions, answer(true))).toBe(true);
    expect(asked).toHaveLength(3);
    expect(await askToClose([], answer(false))).toBe(true);
  });
});
