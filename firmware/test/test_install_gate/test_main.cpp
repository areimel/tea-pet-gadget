#include "InstallGate.h"
#include <unity.h>

void setUp() {}
void tearDown() {}

void test_low_battery_off_charger_is_refused() {
  TEST_ASSERT_FALSE(installgate::allowed(0, false));
  TEST_ASSERT_FALSE(installgate::allowed(29, false));
}

void test_threshold_and_above_is_allowed() {
  TEST_ASSERT_TRUE(installgate::allowed(30, false));
  TEST_ASSERT_TRUE(installgate::allowed(100, false));
}

void test_charging_is_allowed_at_any_level() {
  TEST_ASSERT_TRUE(installgate::allowed(0, true));
  TEST_ASSERT_TRUE(installgate::allowed(29, true));
}

void test_unknown_battery_never_blocks() {
  TEST_ASSERT_TRUE(installgate::allowed(-1, false));
  TEST_ASSERT_TRUE(installgate::allowed(-1, true));
}

int main() {
  UNITY_BEGIN();
  RUN_TEST(test_low_battery_off_charger_is_refused);
  RUN_TEST(test_threshold_and_above_is_allowed);
  RUN_TEST(test_charging_is_allowed_at_any_level);
  RUN_TEST(test_unknown_battery_never_blocks);
  return UNITY_END();
}
