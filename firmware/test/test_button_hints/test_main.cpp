#include "ButtonHints.h"
#include <string.h>
#include <unity.h>

using namespace buttonhints;

void setUp() {}
void tearDown() {}

typedef char Lines[UI_NOTICE_LINES][HINT_NOTICE_CHARS + 1];

void test_order_a_twice_then_b_twice_then_holds() {
  ButtonHints h;
  h.a.twice = "SKIP";
  h.b.twice = "NEXT";
  Lines out;
  TEST_ASSERT_EQUAL(2, noticeLines(h, out));
  TEST_ASSERT_EQUAL_STRING("Double-Click A: SKIP", out[0]);
  TEST_ASSERT_EQUAL_STRING("Double-Click B: NEXT", out[1]);
}

void test_holds_follow_and_skip_missing() {
  ButtonHints h;
  h.b.hold = "END";
  h.a.hold = "MENU";
  Lines out;
  TEST_ASSERT_EQUAL(2, noticeLines(h, out));
  TEST_ASSERT_EQUAL_STRING("Hold A: MENU", out[0]);
  TEST_ASSERT_EQUAL_STRING("Hold B: END", out[1]);
}

void test_null_and_empty_words_are_skipped() {
  ButtonHints h;
  h.a.twice = "";
  h.b.twice = nullptr;
  h.a.hold = "BACK";
  Lines out;
  TEST_ASSERT_EQUAL(1, noticeLines(h, out));
  TEST_ASSERT_EQUAL_STRING("Hold A: BACK", out[0]);
  TEST_ASSERT_EQUAL_STRING("", out[1]);
}

void test_nothing_gives_empty_lines() {
  ButtonHints h;
  Lines out;
  memset(out, 'x', sizeof out);
  TEST_ASSERT_EQUAL(0, noticeLines(h, out));
  for (int i = 0; i < UI_NOTICE_LINES; ++i) TEST_ASSERT_EQUAL_STRING("", out[i]);
}

void test_extra_lines_dropped() {
  ButtonHints h;
  h.a.twice = "A";
  h.b.twice = "B";
  h.a.hold = "C";
  h.b.hold = "D";
  Lines out;
  TEST_ASSERT_EQUAL(UI_NOTICE_LINES, noticeLines(h, out));
  TEST_ASSERT_EQUAL_STRING("Double-Click A: A", out[0]);
  TEST_ASSERT_EQUAL_STRING("Double-Click B: B", out[1]);
}

void test_long_line_truncated_with_nul() {
  ButtonHints h;
  h.a.hold = "ABCDEFGHIJKLMNOPQRST";
  Lines out;
  TEST_ASSERT_EQUAL(1, noticeLines(h, out));
  TEST_ASSERT_EQUAL(HINT_NOTICE_CHARS, (int)strlen(out[0]));
  TEST_ASSERT_EQUAL_STRING_LEN("Hold A: ABCDEFGHIJKLMNOPQ", out[0], HINT_NOTICE_CHARS);
  TEST_ASSERT_EQUAL('\0', out[0][HINT_NOTICE_CHARS]);
}

void test_both_line_comes_last() {
  ButtonHints h;
  h.both = "Main Menu";
  h.b.hold = "END";
  Lines out;
  TEST_ASSERT_EQUAL(2, noticeLines(h, out));
  TEST_ASSERT_EQUAL_STRING("Hold B: END", out[0]);
  TEST_ASSERT_EQUAL_STRING("A+B: Main Menu", out[1]);
}

void test_both_alone_and_default_is_none() {
  ButtonHints h{};
  TEST_ASSERT_NULL(h.both);
  h.both = "Main Menu";
  Lines out;
  TEST_ASSERT_EQUAL(1, noticeLines(h, out));
  TEST_ASSERT_EQUAL_STRING("A+B: Main Menu", out[0]);
}

void test_both_dropped_when_lines_are_taken() {
  ButtonHints h;
  h.a.twice = "A";
  h.b.twice = "B";
  h.both = "Main Menu";
  Lines out;
  TEST_ASSERT_EQUAL(UI_NOTICE_LINES, noticeLines(h, out));
  for (int i = 0; i < UI_NOTICE_LINES; ++i) TEST_ASSERT_NULL(strstr(out[i], "A+B"));
}

int main() {
  UNITY_BEGIN();
  RUN_TEST(test_order_a_twice_then_b_twice_then_holds);
  RUN_TEST(test_holds_follow_and_skip_missing);
  RUN_TEST(test_null_and_empty_words_are_skipped);
  RUN_TEST(test_nothing_gives_empty_lines);
  RUN_TEST(test_extra_lines_dropped);
  RUN_TEST(test_long_line_truncated_with_nul);
  RUN_TEST(test_both_line_comes_last);
  RUN_TEST(test_both_alone_and_default_is_none);
  RUN_TEST(test_both_dropped_when_lines_are_taken);
  return UNITY_END();
}
