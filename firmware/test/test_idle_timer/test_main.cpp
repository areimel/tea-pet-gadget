#include "IdleTimer.h"
#include <unity.h>
#include <cstdint>

void setUp() {}
void tearDown() {}

void test_idle_after_timeout() {
  IdleTimer t(30000);
  t.reset(1000);
  TEST_ASSERT_FALSE(t.update(1000, false));
  TEST_ASSERT_FALSE(t.update(30999, false));
  TEST_ASSERT_TRUE(t.update(31000, false));
  TEST_ASSERT_TRUE(t.idle());
}

void test_reset_wakes() {
  IdleTimer t(30000);
  t.reset(0);
  TEST_ASSERT_TRUE(t.update(40000, false));
  t.reset(40000);
  TEST_ASSERT_FALSE(t.idle());
  TEST_ASSERT_FALSE(t.update(69999, false));
  TEST_ASSERT_TRUE(t.update(70000, false));
}

// The reset may carry a later clock reading than the update that follows it in the same loop
// pass (main.cpp once read millis() separately for input). That must not look like a huge
// elapsed time: the device went dark again right after every wake.
void test_update_earlier_than_reset_stays_awake() {
  IdleTimer t(60000);
  t.reset(1000);
  TEST_ASSERT_TRUE(t.update(61000, false));
  t.reset(61005);                             // input, stamped 5 ms after the loop's `now`
  TEST_ASSERT_FALSE(t.update(61000, false));  // same loop pass, older `now`
  TEST_ASSERT_FALSE(t.update(61010, false));
  TEST_ASSERT_FALSE(t.update(121004, false));
  TEST_ASSERT_TRUE(t.update(121005, false));
}

void test_reset_postpones() {
  IdleTimer t(30000);
  t.reset(0);
  t.update(20000, false);
  t.reset(20000);
  TEST_ASSERT_FALSE(t.update(49999, false));
  TEST_ASSERT_TRUE(t.update(50000, false));
}

void test_busy_holds_awake_and_restarts() {
  IdleTimer t(30000);
  t.reset(0);
  for (uint32_t n = 0; n <= 600000; n += 1000) TEST_ASSERT_FALSE(t.update(n, true));
  TEST_ASSERT_FALSE(t.update(629999, false));
  TEST_ASSERT_TRUE(t.update(630000, false));
}

void test_busy_wakes_idle() {
  IdleTimer t(30000);
  t.reset(0);
  TEST_ASSERT_TRUE(t.update(30000, false));
  TEST_ASSERT_FALSE(t.update(31000, true));
  TEST_ASSERT_FALSE(t.idle());
}

void test_zero_never_idles() {
  IdleTimer t(0);
  t.reset(0);
  TEST_ASSERT_FALSE(t.update(0, false));
  TEST_ASSERT_FALSE(t.update(0x7FFFFFFF, false));
  TEST_ASSERT_FALSE(t.update(0xFFFFFFF0, false));
}

void test_wrap() {
  IdleTimer t(30000);
  const uint32_t t0 = UINT32_MAX - 10000;
  t.reset(t0);
  TEST_ASSERT_FALSE(t.update(UINT32_MAX, false));
  TEST_ASSERT_FALSE(t.update(t0 + 29999, false));  // wrapped
  TEST_ASSERT_TRUE(t.update(t0 + 30000, false));
}

void test_stays_idle_long() {
  IdleTimer t(30000);
  t.reset(5000);
  TEST_ASSERT_TRUE(t.update(40000, false));
  // Walk around the full uint32 range in big steps: the difference wraps back below the timeout.
  for (uint64_t n = 40000; n < 40000ull + 3 * 4294967296ull; n += 1000003)
    TEST_ASSERT_TRUE(t.update(uint32_t(n), false));
  TEST_ASSERT_TRUE(t.update(5000 + 10, false));  // exactly the wrapped-small difference
}

int main() {
  UNITY_BEGIN();
  RUN_TEST(test_idle_after_timeout);
  RUN_TEST(test_reset_wakes);
  RUN_TEST(test_reset_postpones);
  RUN_TEST(test_update_earlier_than_reset_stays_awake);
  RUN_TEST(test_busy_holds_awake_and_restarts);
  RUN_TEST(test_busy_wakes_idle);
  RUN_TEST(test_zero_never_idles);
  RUN_TEST(test_wrap);
  RUN_TEST(test_stays_idle_long);
  return UNITY_END();
}
