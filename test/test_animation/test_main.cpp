#include "Animation.h"
#include <unity.h>

static const uint8_t F4[] = {10, 11, 12, 13};
static const uint8_t F1[] = {7};
static const AnimationDef LOOP4 = {F4, 4, 10, true};   // 100 ms per frame
static const AnimationDef ONCE4 = {F4, 4, 10, false};
static const AnimationDef ONE = {F1, 1, 5, false};
static const AnimationDef ONE_LOOP = {F1, 1, 5, true};
static const AnimationDef FAST = {F4, 4, 30, true};

void setUp() {}
void tearDown() {}

void test_loop_wraps() {
  AnimationPlayer p;
  p.play(LOOP4, 1000);
  TEST_ASSERT_EQUAL(10, p.frame(1000));
  TEST_ASSERT_EQUAL(10, p.frame(1099));
  TEST_ASSERT_EQUAL(11, p.frame(1100));
  TEST_ASSERT_EQUAL(13, p.frame(1399));
  TEST_ASSERT_EQUAL(10, p.frame(1400));
  TEST_ASSERT_EQUAL(11, p.frame(1500));
  TEST_ASSERT_FALSE(p.finished(1000));
  TEST_ASSERT_FALSE(p.finished(999999));
}

void test_once_holds_last_and_finishes() {
  AnimationPlayer p;
  p.play(ONCE4, 0);
  TEST_ASSERT_EQUAL(13, p.frame(300));
  TEST_ASSERT_FALSE(p.finished(300));
  TEST_ASSERT_FALSE(p.finished(399));  // last frame still within its period
  TEST_ASSERT_TRUE(p.finished(400));
  TEST_ASSERT_EQUAL(13, p.frame(400));
  TEST_ASSERT_EQUAL(13, p.frame(100000));
  TEST_ASSERT_TRUE(p.finished(100000));
}

void test_large_jumps() {
  AnimationPlayer p;
  p.play(LOOP4, 0);
  // 3,000,000,000 ms = 300,000,000 frames; divisible by 4 -> frame 0
  TEST_ASSERT_EQUAL(10, p.frame(3000000000u));
  TEST_ASSERT_EQUAL(11, p.frame(3000000100u));
  AnimationPlayer q;
  q.play(FAST, 0);  // elapsed * fps would overflow 32 bits
  const uint64_t n = uint64_t(4000000000u) * 30 / 1000;
  TEST_ASSERT_EQUAL(F4[n % 4], q.frame(4000000000u));
  AnimationPlayer o;
  o.play(ONCE4, 0);
  TEST_ASSERT_EQUAL(13, o.frame(4000000000u));
  TEST_ASSERT_TRUE(o.finished(4000000000u));
}

void test_millis_wraparound() {
  AnimationPlayer p;
  const uint32_t start = 0xFFFFFFFFu - 150;  // wraps 151 ms in
  p.play(LOOP4, start);
  TEST_ASSERT_EQUAL(10, p.frame(start));
  TEST_ASSERT_EQUAL(11, p.frame(start + 100));  // not yet wrapped
  TEST_ASSERT_EQUAL(12, p.frame(start + 250));  // wrapped, now small values
  TEST_ASSERT_EQUAL(13, p.frame(start + 399));
  AnimationPlayer o;
  o.play(ONCE4, start);
  TEST_ASSERT_FALSE(o.finished(start + 399));
  TEST_ASSERT_TRUE(o.finished(start + 400));
}

void test_restart() {
  AnimationPlayer p;
  p.play(ONCE4, 0);
  TEST_ASSERT_TRUE(p.finished(1000));
  p.play(ONCE4, 5000);
  TEST_ASSERT_FALSE(p.finished(5000));
  TEST_ASSERT_EQUAL(10, p.frame(5000));
  TEST_ASSERT_EQUAL(12, p.frame(5200));
  p.play(LOOP4, 5200);  // switching definitions restarts at frame 0
  TEST_ASSERT_EQUAL(10, p.frame(5200));
}

void test_single_frame() {
  AnimationPlayer p;
  p.play(ONE, 100);
  TEST_ASSERT_EQUAL(7, p.frame(100));
  TEST_ASSERT_FALSE(p.finished(299));  // 200 ms period
  TEST_ASSERT_TRUE(p.finished(300));
  TEST_ASSERT_EQUAL(7, p.frame(99999));
  p.play(ONE_LOOP, 100);
  TEST_ASSERT_EQUAL(7, p.frame(99999));
  TEST_ASSERT_FALSE(p.finished(99999));
}

void test_independent_of_call_rate() {
  AnimationPlayer a, b;
  a.play(FAST, 50);
  b.play(FAST, 50);
  // a is sampled every ms, b only sometimes; they must agree at shared times.
  for (uint32_t t = 50; t < 5000; ++t) {
    const uint8_t fa = a.frame(t);
    if (t % 97 == 0) TEST_ASSERT_EQUAL(fa, b.frame(t));
  }
  // Frame changes are monotone steps of one frame period (33.3 ms at 30 fps).
  uint32_t changes = 0;
  uint8_t last = a.frame(50);
  for (uint32_t t = 51; t <= 1050; ++t) {
    const uint8_t f = a.frame(t);
    if (f != last) ++changes;
    last = f;
  }
  TEST_ASSERT_EQUAL(30, changes);
}

void test_unplayed() {
  AnimationPlayer p;
  TEST_ASSERT_EQUAL(0, p.frame(123));
  TEST_ASSERT_TRUE(p.finished(123));
}

int main() {
  UNITY_BEGIN();
  RUN_TEST(test_loop_wraps);
  RUN_TEST(test_once_holds_last_and_finishes);
  RUN_TEST(test_large_jumps);
  RUN_TEST(test_millis_wraparound);
  RUN_TEST(test_restart);
  RUN_TEST(test_single_frame);
  RUN_TEST(test_independent_of_call_rate);
  RUN_TEST(test_unplayed);
  return UNITY_END();
}
