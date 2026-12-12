#include "TimerText.h"
#include <unity.h>
#include <cstring>

void setUp() {}
void tearDown() {}

static void check_clock(uint32_t ms, const char* want) {
  char b[8];
  timertext::clock(b, sizeof b, ms);
  TEST_ASSERT_EQUAL_STRING(want, b);
}

void test_clock_rounds_up() {
  check_clock(25000, "0:25");
  check_clock(24999, "0:25");
  check_clock(24001, "0:25");
  check_clock(24000, "0:24");
  check_clock(1, "0:01");
  check_clock(0, "0:00");
}

void test_clock_minutes() {
  check_clock(60000, "1:00");
  check_clock(60001, "1:01");
  check_clock(110000, "1:50");
  check_clock(3600000, "60:00");
  check_clock(99999999, "99:59");
}

void test_labels() {
  char b[20];
  timertext::steep(b, sizeof b, 1, 6);
  TEST_ASSERT_EQUAL_STRING("STEEP 2/6", b);
  timertext::steep(b, sizeof b, 19, 20);
  TEST_ASSERT_EQUAL_STRING("STEEP 20/20", b);
  timertext::steeps(b, sizeof b, 7);
  TEST_ASSERT_EQUAL_STRING("7 STEEPS", b);
  timertext::steeps(b, sizeof b, 1);
  TEST_ASSERT_EQUAL_STRING("1 STEEP", b);
  timertext::temp(b, sizeof b, 95);
  TEST_ASSERT_EQUAL_STRING("95C", b);
  timertext::position(b, sizeof b, 2, 6);
  TEST_ASSERT_EQUAL_STRING("2/6", b);
}

int main() {
  UNITY_BEGIN();
  RUN_TEST(test_clock_rounds_up);
  RUN_TEST(test_clock_minutes);
  RUN_TEST(test_labels);
  return UNITY_END();
}
