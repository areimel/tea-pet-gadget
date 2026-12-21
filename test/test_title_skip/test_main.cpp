#include "../test_title_sequence/Fixtures.h"
#include <unity.h>

void setUp() {}
void tearDown() {}

// Skip in each phase of the middle card (card 1: FadeIn 1600, Hold 1700, FadeOut 2200) and card 0
// (Drop).
static void skipAt(uint32_t t, uint8_t expectCard, uint32_t base) {
  TitleSequence s;
  s.start(CARDS, 3, FADE, 0);
  s.update(t);
  s.takeCardChanged();
  s.skip(t);
  TEST_ASSERT_EQUAL_UINT8(expectCard, s.card());
  TEST_ASSERT_TRUE(s.takeCardChanged());
  TEST_ASSERT_EQUAL_UINT8(0, s.brightness());
  TEST_ASSERT_FALSE(s.revealing());
  s.update(t + 99);
  TEST_ASSERT_EQUAL_UINT8(expectCard, s.card());
  s.update(t + 100);
  TEST_ASSERT_EQUAL_UINT8(255, s.brightness());
  (void)base;
}

void test_skip_each_phase_of_middle_card() {
  skipAt(1650, 2, 0);  // FadeIn
  skipAt(1900, 2, 0);  // Hold
  skipAt(2250, 2, 0);  // FadeOut
}

void test_skip_in_drop_and_fadein_of_first_card() {
  skipAt(50, 1, 0);
  skipAt(300, 1, 0);
  skipAt(1000, 1, 0);
  skipAt(1550, 1, 0);
}

void test_skip_last_card_goes_to_reveal() {
  const uint32_t times[] = {2350, 2500, 2800, 3250};  // FadeIn, Drop, Hold, FadeOut
  for (uint32_t t : times) {
    TitleSequence s;
    s.start(CARDS, 3, FADE, 0);
    s.update(t);
    s.takeCardChanged();
    s.skip(t);
    TEST_ASSERT_TRUE(s.revealing());
    TEST_ASSERT_EQUAL_UINT8(3, s.card());
    TEST_ASSERT_TRUE(s.takeCardChanged());
    TEST_ASSERT_EQUAL_UINT8(0, s.brightness());
    s.update(t + 100);
    TEST_ASSERT_FALSE(s.active());
  }
}

void test_skip_during_reveal_ignored() {
  TitleSequence s = at(0, 3350);
  s.takeCardChanged();
  s.skip(3350);
  TEST_ASSERT_TRUE(s.revealing());
  TEST_ASSERT_FALSE(s.takeCardChanged());
  TEST_ASSERT_EQUAL_UINT8(127, s.brightness());
  s.update(3400);
  TEST_ASSERT_FALSE(s.active());
  s.skip(3400);  // inactive: nothing
  TEST_ASSERT_FALSE(s.active());
  TEST_ASSERT_FALSE(s.takeCardChanged());
}

void test_fade_zero() {
  TitleSequence s;
  s.start(CARDS, 3, 0, 0);
  TEST_ASSERT_TRUE(s.active());
  TEST_ASSERT_EQUAL_UINT8(255, s.brightness());
  TEST_ASSERT_EQUAL_INT16(-100, s.dropOffsetY(100));
  s.update(399);
  TEST_ASSERT_EQUAL_UINT8(0, s.card());
  s.update(400);  // drop done, hold
  TEST_ASSERT_TRUE(s.takeChime());
  s.update(1399);
  TEST_ASSERT_EQUAL_UINT8(0, s.card());
  s.update(1400);  // card 1: no drop, hold 500
  TEST_ASSERT_EQUAL_UINT8(1, s.card());
  s.update(1900);  // card 2: drop 200, hold 600
  TEST_ASSERT_EQUAL_UINT8(2, s.card());
  s.update(2700);  // 1900+200 drop, +600 hold = 2700 -> reveal of zero length
  TEST_ASSERT_FALSE(s.active());
  TEST_ASSERT_EQUAL_UINT8(3, s.card());
  TEST_ASSERT_EQUAL_UINT8(255, s.brightness());
}

void test_fade_zero_reveal_change_still_reported() {
  TitleSequence s;
  s.start(CARDS, 3, 0, 0);
  s.update(100000);
  TEST_ASSERT_FALSE(s.active());
  TEST_ASSERT_TRUE(s.takeCardChanged());
  TEST_ASSERT_EQUAL_UINT8(3, s.card());
  TEST_ASSERT_FALSE(s.takeCardChanged());
}

void test_fade_zero_skip_last() {
  TitleSequence s;
  s.start(CARDS, 3, 0, 0);
  s.update(2000);
  s.takeCardChanged();
  s.skip(2000);
  TEST_ASSERT_FALSE(s.active());
  TEST_ASSERT_TRUE(s.takeCardChanged());
  TEST_ASSERT_EQUAL_UINT8(3, s.card());
}

void test_count_zero_and_null() {
  TitleSequence s;
  s.start(CARDS, 0, FADE, 5);
  TEST_ASSERT_FALSE(s.active());
  TEST_ASSERT_EQUAL_UINT8(255, s.brightness());
  TEST_ASSERT_FALSE(s.takeCardChanged());
  TEST_ASSERT_FALSE(s.takeChime());
  s.update(1000);
  s.skip(1000);
  TEST_ASSERT_FALSE(s.active());
  s.start(nullptr, 3, FADE, 5);
  TEST_ASSERT_FALSE(s.active());
  TEST_ASSERT_FALSE(s.takeCardChanged());
}

void test_single_big_jump() {
  TitleSequence s;
  s.start(CARDS, 3, FADE, 0);
  s.takeCardChanged();
  s.update(1000000);
  TEST_ASSERT_FALSE(s.active());
  TEST_ASSERT_EQUAL_UINT8(255, s.brightness());
  TEST_ASSERT_EQUAL_UINT8(3, s.card());
  TEST_ASSERT_TRUE(s.takeCardChanged());
}

void test_wrap() {
  const uint32_t t0 = UINT32_MAX - 700;  // wraps during card 0's hold
  TitleSequence s;
  s.start(CARDS, 3, FADE, t0);
  s.update(t0 + 50);
  TEST_ASSERT_EQUAL_UINT8(127, s.brightness());
  s.update(t0 + 500);  // 500 is after the wrap
  TEST_ASSERT_TRUE(s.takeChime());
  s.update(t0 + 1600);
  TEST_ASSERT_EQUAL_UINT8(1, s.card());
  s.update(t0 + 3300);
  TEST_ASSERT_TRUE(s.revealing());
  s.update(t0 + 3400);
  TEST_ASSERT_FALSE(s.active());
}

void test_restart() {
  TitleSequence s = at(0, 3500);
  s.start(CARDS, 3, FADE, 10000);
  TEST_ASSERT_TRUE(s.active());
  TEST_ASSERT_EQUAL_UINT8(0, s.card());
  TEST_ASSERT_TRUE(s.takeCardChanged());
}

int main() {
  UNITY_BEGIN();
  RUN_TEST(test_skip_each_phase_of_middle_card);
  RUN_TEST(test_skip_in_drop_and_fadein_of_first_card);
  RUN_TEST(test_skip_last_card_goes_to_reveal);
  RUN_TEST(test_skip_during_reveal_ignored);
  RUN_TEST(test_fade_zero);
  RUN_TEST(test_fade_zero_reveal_change_still_reported);
  RUN_TEST(test_fade_zero_skip_last);
  RUN_TEST(test_count_zero_and_null);
  RUN_TEST(test_single_big_jump);
  RUN_TEST(test_wrap);
  RUN_TEST(test_restart);
  return UNITY_END();
}
