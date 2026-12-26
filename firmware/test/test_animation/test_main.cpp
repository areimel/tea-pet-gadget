#include "Animation.h"
#include <unity.h>

static const uint8_t F4[] = {10, 11, 12, 13};
static const uint8_t F1[] = {7};
static const AnimationDef LOOP4 = {"t", F4, 4, 10, true};   // 100 ms per frame
static const AnimationDef ONCE4 = {"t", F4, 4, 10, false};
static const AnimationDef ONE = {"t", F1, 1, 5, false};
static const AnimationDef ONE_LOOP = {"t", F1, 1, 5, true};
static const AnimationDef FAST = {"t", F4, 4, 30, true};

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

// Reference: the frame a never-wrapping 64-bit clock would show.
static uint8_t reference(const AnimationDef& d, uint64_t elapsed64) {
  const uint64_t n = elapsed64 * d.fps / 1000;
  return d.frames[d.loop ? n % d.frameCount : (n < d.frameCount ? n : d.frameCount - 1u)];
}

void test_rebase_keeps_frames_identical() {
  // 30 fps x 4 frames (loop 133.33 ms, not an integer) and 10 fps x 4 frames, started near a wrap.
  const AnimationDef* defs[] = {&FAST, &LOOP4};
  for (const AnimationDef* d : defs) {
    AnimationPlayer p;
    const uint32_t start = 0xFFFFF000u;
    p.play(*d, start);
    uint64_t e = 0;
    // Step 997 ms at a time for 120 days of simulated time, rebasing on every update.
    for (; e < 120ull * 24 * 3600 * 1000; e += 997) {
      const uint32_t now = start + uint32_t(e);
      p.rebase(now);
      TEST_ASSERT_EQUAL(reference(*d, e), p.frame(now));
    }
  }
}

void test_rebase_is_noop_early_and_restart_safe() {
  AnimationPlayer p;
  p.play(LOOP4, 1000);
  p.rebase(1500);
  TEST_ASSERT_EQUAL(10, p.frame(1000));
  TEST_ASSERT_EQUAL(12, p.frame(1250));
  p.rebase(1250);  // repeated rebase calls are harmless
  p.rebase(1250);
  TEST_ASSERT_EQUAL(12, p.frame(1250));
}

void test_rebase_without_play_and_odd_rates() {
  AnimationPlayer none;
  none.rebase(5);
  TEST_ASSERT_EQUAL(0, none.frame(5));
  static const uint8_t f7[] = {1, 2, 3, 4, 5, 6, 7};
  static const AnimationDef SEVEN = {"t", f7, 7, 7, true};   // 7 frames at 7 fps: unit 1000 ms
  static const AnimationDef ODD = {"t", f7, 7, 12, true};    // fps 12 vs loop 7000 ms
  const AnimationDef* defs[] = {&SEVEN, &ODD};
  for (const AnimationDef* d : defs) {
    AnimationPlayer p;
    p.play(*d, 123);
    for (uint64_t e = 0; e < 60ull * 24 * 3600 * 1000; e += 1999) {
      p.rebase(123 + uint32_t(e));
      TEST_ASSERT_EQUAL(reference(*d, e), p.frame(123 + uint32_t(e)));
    }
  }
}

void test_rebase_one_shot_stays_finished() {
  AnimationPlayer p;
  p.play(ONCE4, 0);
  uint64_t e = 0;
  for (; e < 100ull * 24 * 3600 * 1000; e += 100000) {
    const uint32_t now = uint32_t(e);
    p.rebase(now);
    if (e >= 400) {
      TEST_ASSERT_TRUE(p.finished(now));
      TEST_ASSERT_EQUAL(13, p.frame(now));
    }
  }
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
  RUN_TEST(test_rebase_keeps_frames_identical);
  RUN_TEST(test_rebase_is_noop_early_and_restart_safe);
  RUN_TEST(test_rebase_without_play_and_odd_rates);
  RUN_TEST(test_rebase_one_shot_stays_finished);
  return UNITY_END();
}
