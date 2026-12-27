import { test } from "node:test";
import assert from "node:assert/strict";
import { readFirmwareFile } from "../src/lib/device";
import { clockText, positionText, steepsText, steepText, tempText } from "../src/lib/screen";

// The expected texts are read out of the firmware's own host tests, so the two cannot drift apart unseen.
const source = readFirmwareFile("test/test_timer_text/test_main.cpp");
const formats: Record<string, (...args: number[]) => string> = {
  steep: (i, n) => steepText(i!, n!),
  steeps: (n) => steepsText(n!),
  temp: (c) => tempText(c!),
  position: (p, n) => positionText(p!, n!),
};

test("clockText matches the C++ clock cases", () => {
  const cases = [...source.matchAll(/check_clock\((\d+), "([^"]+)"\)/g)];
  assert.ok(cases.length >= 11);
  for (const [, ms, want] of cases) assert.equal(clockText(Number(ms)), want, `${ms} ms`);
});

test("the other timer texts match the C++ label cases", () => {
  const call = /timertext::(\w+)\(b, sizeof b, ([\d, ]+)\);\s*TEST_ASSERT_EQUAL_STRING\("([^"]+)", b\)/g;
  const cases = [...source.matchAll(call)];
  assert.deepEqual([...new Set(cases.map((c) => c[1]))].sort(), Object.keys(formats).sort());
  for (const [, name, args, want] of cases) assert.equal(formats[name!]!(...args!.split(",").map(Number)), want);
});
