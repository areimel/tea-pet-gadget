#include "InfoText.h"
#include <unity.h>
#include <cstring>

void setUp() {}
void tearDown() {}

static void check_size(uint32_t bytes, const char* want) {
  char b[16];
  infotext::size(b, sizeof b, bytes);
  TEST_ASSERT_EQUAL_STRING(want, b);
}

void test_size() {
  check_size(0, "0.0K");
  check_size(5300, "5.1K");
  check_size(10239, "9.9K");  // truncated, not rounded
  check_size(10240, "10K");
  check_size(349184 + 1000, "341K");
  check_size(1024 * 1024 - 1, "1023K");
  check_size(1024 * 1024, "1.0M");
  check_size(1363149, "1.3M");
  check_size(8u * 1024 * 1024, "8.0M");
  check_size(10u * 1024 * 1024 - 1, "9.9M");
  check_size(16u * 1024 * 1024, "16M");
  check_size(0xFFFFFFFFu, "4095M");
}

static void check_used(uint32_t used, uint32_t total, const char* want) {
  char b[16];
  infotext::usedOf(b, sizeof b, used, total);
  TEST_ASSERT_EQUAL_STRING(want, b);
}

void test_used_of() {
  check_used(92 * 1024, 341 * 1024, "92K OF 341K");
  check_used(0, 8u * 1024 * 1024, "0.0K OF 8.0M");
  check_used(5, 0, "NONE");
  check_used(0, 0, "NONE");
  check_used(900 * 1024, 100 * 1024, "100K OF 100K");  // used capped at total
  check_used(1023 * 1024, 1023 * 1024, "1023K OF 1023K");  // the longest
}

static void check_uptime(uint32_t s, const char* want) {
  char b[16];
  infotext::uptime(b, sizeof b, s);
  TEST_ASSERT_EQUAL_STRING(want, b);
}

void test_uptime() {
  check_uptime(0, "0:00:00");
  check_uptime(4 * 3600 + 12 * 60 + 9, "4:12:09");
  check_uptime(86399, "23:59:59");
  check_uptime(86400, "1D 00:00");
  check_uptime(86400 + 4 * 3600 + 12 * 60 + 59, "1D 04:12");
  check_uptime(0xFFFFFFFFu, "49710D 06:28");
}

void test_volts() {
  char b[16];
  infotext::volts(b, sizeof b, 4129);
  TEST_ASSERT_EQUAL_STRING("4.12V", b);
  infotext::volts(b, sizeof b, 3005);
  TEST_ASSERT_EQUAL_STRING("3.00V", b);
  infotext::volts(b, sizeof b, 0);
  TEST_ASSERT_EQUAL_STRING("NONE", b);
  infotext::volts(b, sizeof b, -5);
  TEST_ASSERT_EQUAL_STRING("NONE", b);
  infotext::volts(b, sizeof b, 2000000000);
  TEST_ASSERT_EQUAL_STRING("9.99V", b);
  infotext::volts(b, sizeof b, -2000000000);
  TEST_ASSERT_EQUAL_STRING("NONE", b);
}

void test_battery() {
  char b[16];
  infotext::battery(b, sizeof b, 87, false);
  TEST_ASSERT_EQUAL_STRING("BATTERY 87", b);
  infotext::battery(b, sizeof b, 87, true);
  TEST_ASSERT_EQUAL_STRING("CHARGING 87", b);
  infotext::battery(b, sizeof b, -1, true);
  TEST_ASSERT_EQUAL_STRING("NO BATTERY", b);
  infotext::battery(b, sizeof b, 250, true);
  TEST_ASSERT_EQUAL_STRING("CHARGING 100", b);
  infotext::battery(b, sizeof b, 0, false);
  TEST_ASSERT_EQUAL_STRING("BATTERY 0", b);
}

void test_length_limits_for_any_input() {
  const uint32_t vals[] = {0, 1, 1023, 1024, 10239, 10240, 1048575, 1048576, 10485759, 10485760,
                           86399, 86400, 0x7FFFFFFFu, 0x80000000u, 0xFFFFFFFFu};
  char b[40];
  for (uint32_t v : vals) {
    infotext::size(b, sizeof b, v);
    TEST_ASSERT_TRUE(strlen(b) <= 12);
    infotext::uptime(b, sizeof b, v);
    TEST_ASSERT_TRUE(strlen(b) <= 12);
    infotext::volts(b, sizeof b, int(v));
    TEST_ASSERT_TRUE(strlen(b) <= 12);
    infotext::battery(b, sizeof b, int(v), true);
    TEST_ASSERT_TRUE(strlen(b) <= 12);
    for (uint32_t t : vals) {
      infotext::usedOf(b, sizeof b, v, t);
      TEST_ASSERT_TRUE(strlen(b) <= 14);
    }
  }
}

void test_small_buffer_is_safe() {
  char b[4];
  infotext::uptime(b, sizeof b, 4 * 3600 + 12 * 60 + 9);
  TEST_ASSERT_EQUAL_STRING("4:1", b);
}

int main() {
  UNITY_BEGIN();
  RUN_TEST(test_size);
  RUN_TEST(test_used_of);
  RUN_TEST(test_uptime);
  RUN_TEST(test_volts);
  RUN_TEST(test_battery);
  RUN_TEST(test_length_limits_for_any_input);
  RUN_TEST(test_small_buffer_is_safe);
  return UNITY_END();
}
