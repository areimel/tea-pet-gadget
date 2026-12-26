#include "AlertSchedule.h"
#include <unity.h>
#include <cstdint>

void setUp() {}
void tearDown() {}

// Ticks every `period` ms from t0 for `span` ms; returns the offsets at which it fired.
struct Fires {
  uint32_t at[16];
  int n = 0;
};
static Fires run(AlertSchedule& a, uint32_t t0, uint32_t span, uint32_t period) {
  Fires f;
  for (uint32_t t = 0; t <= span; t += period)
    if (a.update(t0 + t) && f.n < 16) f.at[f.n++] = t;
  return f;
}

void test_three_plays() {
  AlertSchedule a;
  a.start(1000, 15000, 3);
  TEST_ASSERT_TRUE(a.active());
  TEST_ASSERT_EQUAL_UINT8(3, a.plays());
  TEST_ASSERT_EQUAL_UINT8(0, a.played());
  Fires f = run(a, 1000, 120000, 100);
  TEST_ASSERT_EQUAL_INT(3, f.n);
  TEST_ASSERT_EQUAL_UINT32(0, f.at[0]);
  TEST_ASSERT_EQUAL_UINT32(15000, f.at[1]);
  TEST_ASSERT_EQUAL_UINT32(30000, f.at[2]);
  TEST_ASSERT_EQUAL_UINT8(3, a.played());
}

void test_fires_once_per_due() {
  AlertSchedule a;
  a.start(0, 15000, 3);
  TEST_ASSERT_TRUE(a.update(0));
  TEST_ASSERT_FALSE(a.update(0));
  TEST_ASSERT_FALSE(a.update(14999));
  TEST_ASSERT_TRUE(a.update(15000));
  TEST_ASSERT_FALSE(a.update(15000));
}

void test_dismiss() {
  AlertSchedule a;
  a.start(0, 15000, 3);
  a.update(0);
  a.dismiss();
  TEST_ASSERT_FALSE(a.active());
  TEST_ASSERT_FALSE(a.update(15000));
  TEST_ASSERT_FALSE(a.update(40000));
  TEST_ASSERT_EQUAL_UINT8(1, a.played());
}

void test_active_after_last_until_dismiss() {
  AlertSchedule a;
  a.start(0, 15000, 3);
  run(a, 0, 60000, 500);
  TEST_ASSERT_TRUE(a.active());
  a.dismiss();
  TEST_ASSERT_FALSE(a.active());
}

void test_no_burst_after_stall() {
  AlertSchedule a;
  a.start(0, 15000, 3);
  TEST_ASSERT_TRUE(a.update(0));
  TEST_ASSERT_TRUE(a.update(50000));  // stalled past two intervals: one fire
  TEST_ASSERT_EQUAL_UINT8(2, a.played());
  TEST_ASSERT_FALSE(a.update(50001));
  TEST_ASSERT_FALSE(a.update(64999));
  TEST_ASSERT_TRUE(a.update(65000));
  TEST_ASSERT_FALSE(a.update(200000));
  TEST_ASSERT_EQUAL_UINT8(3, a.played());
}

void test_single_play() {
  AlertSchedule a;
  a.start(10, 15000, 1);
  TEST_ASSERT_TRUE(a.update(10));
  TEST_ASSERT_FALSE(a.update(15010));
  TEST_ASSERT_TRUE(a.active());
}

void test_restart() {
  AlertSchedule a;
  a.start(0, 15000, 3);
  a.dismiss();
  a.start(100000, 15000, 2);
  TEST_ASSERT_TRUE(a.active());
  TEST_ASSERT_EQUAL_UINT8(0, a.played());
  TEST_ASSERT_TRUE(a.update(100000));
}

void test_wrap() {
  AlertSchedule a;
  const uint32_t t0 = UINT32_MAX - 20000;
  a.start(t0, 15000, 3);
  Fires f = run(a, t0, 60000, 100);
  TEST_ASSERT_EQUAL_INT(3, f.n);
  TEST_ASSERT_EQUAL_UINT32(0, f.at[0]);
  TEST_ASSERT_EQUAL_UINT32(15000, f.at[1]);
  TEST_ASSERT_EQUAL_UINT32(30000, f.at[2]);
}

void test_not_started() {
  AlertSchedule a;
  TEST_ASSERT_FALSE(a.active());
  TEST_ASSERT_FALSE(a.update(0));
}

int main() {
  UNITY_BEGIN();
  RUN_TEST(test_three_plays);
  RUN_TEST(test_fires_once_per_due);
  RUN_TEST(test_dismiss);
  RUN_TEST(test_active_after_last_until_dismiss);
  RUN_TEST(test_no_burst_after_stall);
  RUN_TEST(test_single_play);
  RUN_TEST(test_restart);
  RUN_TEST(test_wrap);
  RUN_TEST(test_not_started);
  return UNITY_END();
}
