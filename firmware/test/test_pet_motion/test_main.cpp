#include "PetMotion.h"
#include <unity.h>
#include <initializer_list>

using namespace petmotion;

void test_zero_at_start() {
  for (PetMotion m : {PetMotion::None, PetMotion::Hop, PetMotion::Pace}) {
    Offset o = offset(m, 0);
    TEST_ASSERT_EQUAL_INT(0, o.dx);
    TEST_ASSERT_EQUAL_INT(0, o.dy);
  }
}

void test_none_always_zero() {
  for (uint32_t t = 0; t < 5000; t += 7) {
    Offset o = offset(PetMotion::None, t);
    TEST_ASSERT_EQUAL_INT(0, o.dx);
    TEST_ASSERT_EQUAL_INT(0, o.dy);
  }
}

void test_hop_bounds_axes_and_peak() {
  int minDy = 0;
  for (uint32_t t = 0; t < 4 * HOP_PERIOD_MS; ++t) {
    Offset o = offset(PetMotion::Hop, t);
    TEST_ASSERT_EQUAL_INT(0, o.dx);
    TEST_ASSERT_TRUE(o.dy <= 0 && o.dy >= -HOP_PEAK_PX);
    if (o.dy < minDy) minDy = o.dy;
  }
  TEST_ASSERT_EQUAL_INT(-HOP_PEAK_PX, minDy);
}

void test_pace_bounds_axes_and_extremes() {
  int lo = 0, hi = 0;
  for (uint32_t t = 0; t < 4 * PACE_PERIOD_MS; ++t) {
    Offset o = offset(PetMotion::Pace, t);
    TEST_ASSERT_EQUAL_INT(0, o.dy);
    TEST_ASSERT_TRUE(o.dx >= -PACE_AMPLITUDE_PX && o.dx <= PACE_AMPLITUDE_PX);
    if (o.dx < lo) lo = o.dx;
    if (o.dx > hi) hi = o.dx;
  }
  TEST_ASSERT_EQUAL_INT(-PACE_AMPLITUDE_PX, lo);
  TEST_ASSERT_EQUAL_INT(PACE_AMPLITUDE_PX, hi);
}

void test_periodic() {
  for (uint32_t t = 0; t < 3000; t += 13) {
    Offset a = offset(PetMotion::Hop, t), b = offset(PetMotion::Hop, t + 3 * HOP_PERIOD_MS);
    TEST_ASSERT_EQUAL_INT(a.dy, b.dy);
    Offset c = offset(PetMotion::Pace, t), d = offset(PetMotion::Pace, t + 2 * PACE_PERIOD_MS);
    TEST_ASSERT_EQUAL_INT(c.dx, d.dx);
  }
}

void test_pace_continuous_and_zero_at_period() {
  TEST_ASSERT_EQUAL_INT(0, offset(PetMotion::Pace, PACE_PERIOD_MS).dx);
  TEST_ASSERT_EQUAL_INT(0, offset(PetMotion::Pace, PACE_PERIOD_MS / 2).dx);
  TEST_ASSERT_EQUAL_INT(0, offset(PetMotion::Hop, HOP_PERIOD_MS).dy);
  for (uint32_t t = 1; t < 2 * PACE_PERIOD_MS; ++t) {
    int step = offset(PetMotion::Pace, t).dx - offset(PetMotion::Pace, t - 1).dx;
    TEST_ASSERT_TRUE(step >= -1 && step <= 1);
  }
}

void test_wrap_safe_large_elapsed() {
  Offset o = offset(PetMotion::Hop, 0xFFFFFFFFu);
  TEST_ASSERT_TRUE(o.dy <= 0 && o.dy >= -HOP_PEAK_PX);
}

int main() {
  UNITY_BEGIN();
  RUN_TEST(test_zero_at_start);
  RUN_TEST(test_none_always_zero);
  RUN_TEST(test_hop_bounds_axes_and_peak);
  RUN_TEST(test_pace_bounds_axes_and_extremes);
  RUN_TEST(test_periodic);
  RUN_TEST(test_pace_continuous_and_zero_at_period);
  RUN_TEST(test_wrap_safe_large_elapsed);
  return UNITY_END();
}
