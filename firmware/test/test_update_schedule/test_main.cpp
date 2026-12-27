#include "UpdateSchedule.h"
#include <unity.h>
#include <initializer_list>

void setUp() {}
void tearDown() {}

using update::CheckSchedule;

static const uint32_t DAY = 24u * 3600u * 1000u;
static const uint32_t HOUR = 3600u * 1000u;

void test_first_check_60s_after_online() {
  CheckSchedule s(DAY);
  TEST_ASSERT_FALSE(s.due(1000, true, false));  // first seen online
  TEST_ASSERT_FALSE(s.due(60999, true, false));
  TEST_ASSERT_TRUE(s.due(61000, true, false));
}

void test_once_until_finished() {
  CheckSchedule s(DAY);
  s.due(0, true, false);
  TEST_ASSERT_TRUE(s.due(60000, true, false));
  TEST_ASSERT_FALSE(s.due(60001, true, false));
  TEST_ASSERT_FALSE(s.due(60000 + 10 * DAY, true, false));
  s.finished(70000, true);
  TEST_ASSERT_FALSE(s.due(70000 + DAY - 1, true, false));
  TEST_ASSERT_TRUE(s.due(70000 + DAY, true, false));
}

void test_failure_retries_in_an_hour() {
  CheckSchedule s(DAY);
  s.due(0, true, false);
  TEST_ASSERT_TRUE(s.due(60000, true, false));
  s.finished(65000, false);
  TEST_ASSERT_FALSE(s.due(65000 + HOUR - 1, true, false));
  TEST_ASSERT_TRUE(s.due(65000 + HOUR, true, false));
}

void test_failure_uses_short_interval() {
  CheckSchedule s(600000);  // 10 min
  s.due(0, true, false);
  TEST_ASSERT_TRUE(s.due(60000, true, false));
  s.finished(60000, false);
  TEST_ASSERT_FALSE(s.due(60000 + 599999, true, false));
  TEST_ASSERT_TRUE(s.due(60000 + 600000, true, false));
}

void test_never_while_offline_stays_pending() {
  CheckSchedule s(DAY);
  TEST_ASSERT_FALSE(s.due(0, false, false));
  TEST_ASSERT_FALSE(s.due(500000, false, false));
  TEST_ASSERT_FALSE(s.due(500001, true, false));  // first online now: 60 s from here
  TEST_ASSERT_TRUE(s.due(560001, true, false));
  s.finished(560001, true);
  TEST_ASSERT_FALSE(s.due(560001 + DAY, false, false));  // due but offline
  TEST_ASSERT_FALSE(s.due(560001 + DAY + 5000, false, false));
  TEST_ASSERT_TRUE(s.due(560001 + DAY + 5001, true, false));  // fires once back online
  TEST_ASSERT_FALSE(s.due(560001 + DAY + 5002, true, false));
}

void test_busy_defers() {
  CheckSchedule s(DAY);
  s.due(0, true, false);
  TEST_ASSERT_FALSE(s.due(60000, true, true));
  TEST_ASSERT_FALSE(s.due(90000, true, true));
  TEST_ASSERT_TRUE(s.due(90001, true, false));
}

void test_pending_survives_long_wait() {
  // Offline for longer than 2^31 ms after becoming due: it must still fire when conditions allow.
  CheckSchedule s(DAY);
  s.due(0, true, false);
  s.finished(0, true);
  uint32_t now = 0;
  for (int i = 0; i < 400; i++) {  // 400 * 6 h = 100 days, polled while offline
    now += 6 * HOUR;
    TEST_ASSERT_FALSE(s.due(now, false, false));
  }
  TEST_ASSERT_TRUE(s.due(now + 1, true, false));
  TEST_ASSERT_FALSE(s.due(now + 2, true, false));
}

void test_wraparound_week_interval() {
  const uint32_t week = 7 * DAY;
  CheckSchedule s(week);
  const uint32_t t0 = 0xFFFFFFFFu - 30000;  // first online just before the wrap
  TEST_ASSERT_FALSE(s.due(t0, true, false));
  TEST_ASSERT_FALSE(s.due(t0 + 59999, true, false));
  TEST_ASSERT_TRUE(s.due(t0 + 60000, true, false));
  const uint32_t t1 = t0 + 61000;  // wrapped
  s.finished(t1, true);
  TEST_ASSERT_FALSE(s.due(t1 + week - 1, true, false));
  TEST_ASSERT_TRUE(s.due(t1 + week, true, false));
}

void test_wraparound_across_clock_range() {
  const uint32_t week = 7 * DAY;
  for (uint32_t start : {0u, 0x7FFFFFFFu, 0x80000000u, 0xFFFF0000u, 0xA0000000u}) {
    CheckSchedule s(week);
    s.due(start, true, false);
    TEST_ASSERT_FALSE(s.due(start + 59999, true, false));
    TEST_ASSERT_TRUE(s.due(start + 60000, true, false));
    s.finished(start + 60000, false);
    TEST_ASSERT_FALSE(s.due(start + 60000 + HOUR - 1, true, false));
    TEST_ASSERT_TRUE(s.due(start + 60000 + HOUR, true, false));
  }
}

void test_manual_finished_without_due() {
  CheckSchedule s(DAY);
  s.finished(5000, true);  // a manual check, never online-armed
  TEST_ASSERT_FALSE(s.due(5000 + 60000, true, false));  // the 60 s start-up check is skipped
  TEST_ASSERT_FALSE(s.due(5000 + DAY - 1, true, false));
  TEST_ASSERT_TRUE(s.due(5000 + DAY, true, false));
}

void test_manual_finished_during_pending() {
  CheckSchedule s(DAY);
  s.due(0, true, false);
  TEST_ASSERT_TRUE(s.due(60000, true, false));
  s.finished(61000, true);  // the manual check was the one in flight
  TEST_ASSERT_FALSE(s.due(61001, true, false));
  s.finished(70000, false);  // another manual one, failed
  TEST_ASSERT_TRUE(s.due(70000 + HOUR, true, false));
}

int main() {
  UNITY_BEGIN();
  RUN_TEST(test_first_check_60s_after_online);
  RUN_TEST(test_once_until_finished);
  RUN_TEST(test_failure_retries_in_an_hour);
  RUN_TEST(test_failure_uses_short_interval);
  RUN_TEST(test_never_while_offline_stays_pending);
  RUN_TEST(test_busy_defers);
  RUN_TEST(test_pending_survives_long_wait);
  RUN_TEST(test_wraparound_week_interval);
  RUN_TEST(test_wraparound_across_clock_range);
  RUN_TEST(test_manual_finished_without_due);
  RUN_TEST(test_manual_finished_during_pending);
  return UNITY_END();
}
