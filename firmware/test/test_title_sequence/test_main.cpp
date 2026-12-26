#include "Fixtures.h"
#include <unity.h>

void setUp() {}
void tearDown() {}

void test_start_state() {
  TitleSequence s;
  s.start(CARDS, 3, FADE, 1000);
  TEST_ASSERT_TRUE(s.active());
  TEST_ASSERT_EQUAL_UINT8(0, s.card());
  TEST_ASSERT_FALSE(s.revealing());
  TEST_ASSERT_EQUAL_UINT8(0, s.brightness());
  TEST_ASSERT_TRUE(s.takeCardChanged());
  TEST_ASSERT_FALSE(s.takeCardChanged());
}

void test_brightness_ramps() {
  TEST_ASSERT_EQUAL_UINT8(127, at(0, 50).brightness());   // fade in middle
  TEST_ASSERT_EQUAL_UINT8(255, at(0, 100).brightness());  // end of fade in = start of drop
  TEST_ASSERT_EQUAL_UINT8(255, at(0, 300).brightness());  // drop
  TEST_ASSERT_EQUAL_UINT8(255, at(0, 1000).brightness()); // hold
  TEST_ASSERT_EQUAL_UINT8(255, at(0, 1500).brightness()); // start of fade out
  TEST_ASSERT_EQUAL_UINT8(128, at(0, 1550).brightness()); // fade out middle
  TEST_ASSERT_EQUAL_UINT8(0, at(0, 1600).brightness());   // next card fade in start
  TEST_ASSERT_EQUAL_UINT8(0, at(0, 3300).brightness());   // reveal start
  TEST_ASSERT_EQUAL_UINT8(127, at(0, 3350).brightness()); // reveal middle
}

void test_phase_order_with_and_without_drop() {
  TEST_ASSERT_EQUAL_UINT8(0, at(0, 1599).card());
  TEST_ASSERT_EQUAL_UINT8(1, at(0, 1600).card());
  TEST_ASSERT_EQUAL_UINT8(1, at(0, 2299).card());
  TEST_ASSERT_EQUAL_UINT8(2, at(0, 2300).card());
  TEST_ASSERT_EQUAL_UINT8(2, at(0, 3299).card());
  TitleSequence s = at(0, 3300);
  TEST_ASSERT_EQUAL_UINT8(3, s.card());
  TEST_ASSERT_TRUE(s.revealing());
  TEST_ASSERT_TRUE(s.active());
  s.update(3399);
  TEST_ASSERT_TRUE(s.active());
  s.update(3400);
  TEST_ASSERT_FALSE(s.active());
  TEST_ASSERT_FALSE(s.revealing());
  TEST_ASSERT_EQUAL_UINT8(255, s.brightness());
  TEST_ASSERT_EQUAL_UINT8(3, s.card());
}

void test_drop_offset() {
  const int16_t D = 100;
  TEST_ASSERT_EQUAL_INT16(-100, at(0, 0).dropOffsetY(D));
  TEST_ASSERT_EQUAL_INT16(-100, at(0, 99).dropOffsetY(D));
  TEST_ASSERT_EQUAL_INT16(-100, at(0, 100).dropOffsetY(D));  // start of drop
  TEST_ASSERT_EQUAL_INT16(-25, at(0, 300).dropOffsetY(D));   // half way: (1/2)^2
  TEST_ASSERT_EQUAL_INT16(0, at(0, 500).dropOffsetY(D));     // hold
  TEST_ASSERT_EQUAL_INT16(0, at(0, 1000).dropOffsetY(D));
  TEST_ASSERT_EQUAL_INT16(0, at(0, 1550).dropOffsetY(D));
  TEST_ASSERT_EQUAL_INT16(0, at(0, 3350).dropOffsetY(D));  // reveal
  int16_t prev = -D;
  for (uint32_t t = 100; t <= 500; t++) {
    const int16_t y = at(0, t).dropOffsetY(D);
    TEST_ASSERT_TRUE(y >= prev);
    TEST_ASSERT_TRUE(y >= -D && y <= 0);
    prev = y;
  }
  TEST_ASSERT_EQUAL_INT16(0, prev);
}

void test_no_drop_card_offset_zero() {
  for (uint32_t t = 1600; t < 2300; t += 10) TEST_ASSERT_EQUAL_INT16(0, at(0, t).dropOffsetY(80));
  // card 2 has a drop again
  TEST_ASSERT_EQUAL_INT16(-80, at(0, 2300).dropOffsetY(80));
}

void test_inactive_offset_zero() {
  TitleSequence s;
  TEST_ASSERT_EQUAL_INT16(0, s.dropOffsetY(80));
  TEST_ASSERT_EQUAL_INT16(0, at(0, 99999).dropOffsetY(80));
}

void test_chime_once_at_hold_start() {
  TitleSequence s;
  s.start(CARDS, 3, FADE, 0);
  for (uint32_t t = 0; t < 500; t++) {
    s.update(t);
    TEST_ASSERT_FALSE(s.takeChime());
  }
  s.update(500);
  TEST_ASSERT_TRUE(s.takeChime());
  TEST_ASSERT_FALSE(s.takeChime());
  for (uint32_t t = 501; t <= 3500; t++) {
    s.update(t);
    TEST_ASSERT_FALSE(s.takeChime());  // cards 1 and 2 have no chime
  }
}

void test_chime_after_big_jump_still_pending() {
  TitleSequence s = at(0, 700);
  TEST_ASSERT_TRUE(s.takeChime());
}

void test_chime_without_drop() {
  static const TitleCardDef c[] = {{300, TITLE_NO_DROP, 0, CHIME, 2}};
  TitleSequence s;
  s.start(c, 1, FADE, 0);
  s.update(99);
  TEST_ASSERT_FALSE(s.takeChime());
  s.update(100);
  TEST_ASSERT_TRUE(s.takeChime());
}

void test_chime_dropped_by_skip() {
  TitleSequence s;
  s.start(CARDS, 3, FADE, 0);
  s.update(300);
  s.skip(300);
  s.update(300 + 400);
  TEST_ASSERT_FALSE(s.takeChime());
  // skip with the chime pending but untaken
  TitleSequence u = at(0, 600);
  u.skip(600);
  TEST_ASSERT_FALSE(u.takeChime());
}

void test_card_changed_once_per_card_and_reveal() {
  TitleSequence s;
  s.start(CARDS, 3, FADE, 0);
  int changes = 0;
  uint8_t last = 255;
  for (uint32_t t = 0; t <= 4000; t++) {
    s.update(t);
    if (s.takeCardChanged()) {
      changes++;
      TEST_ASSERT_EQUAL_UINT8(uint8_t(changes - 1), s.card());
      last = s.card();
    }
  }
  TEST_ASSERT_EQUAL_INT(4, changes);
  TEST_ASSERT_EQUAL_UINT8(3, last);
}

int main() {
  UNITY_BEGIN();
  RUN_TEST(test_start_state);
  RUN_TEST(test_brightness_ramps);
  RUN_TEST(test_phase_order_with_and_without_drop);
  RUN_TEST(test_drop_offset);
  RUN_TEST(test_no_drop_card_offset_zero);
  RUN_TEST(test_inactive_offset_zero);
  RUN_TEST(test_chime_once_at_hold_start);
  RUN_TEST(test_chime_after_big_jump_still_pending);
  RUN_TEST(test_chime_without_drop);
  RUN_TEST(test_chime_dropped_by_skip);
  RUN_TEST(test_card_changed_once_per_card_and_reveal);
  return UNITY_END();
}
