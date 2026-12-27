#include "Jingles.h"
#include "StepPlayer.h"
#include <unity.h>
#include <cstdint>

void setUp() {}
void tearDown() {}

static const Step SEQ[] = {{100, 10}, {0, 20}, {200, 30}};  // boundaries 10, 30, 60

// Ticks every `period` from t0 to t0+upto, collects (time, value) of each new step.
struct Got {
  uint32_t at[8];
  uint16_t value[8];
  int n = 0;
};
static Got run(StepPlayer& p, uint32_t t0, uint32_t upto, uint32_t period) {
  Got g;
  Step s;
  for (uint32_t t = 0; t <= upto; t += period)
    if (p.update(t0 + t, s) && g.n < 8) {
      g.at[g.n] = t;
      g.value[g.n++] = s.value;
    }
  return g;
}

void test_first_update_is_step0() {
  StepPlayer p;
  p.play(SEQ, 3, 1000);
  TEST_ASSERT_TRUE(p.active());
  Step s{9, 9};
  TEST_ASSERT_TRUE(p.update(1000, s));
  TEST_ASSERT_EQUAL_UINT16(100, s.value);
  TEST_ASSERT_FALSE(p.update(1005, s));
}

void test_rate_independent() {
  const uint32_t periods[] = {1, 7, 50};
  for (uint32_t per : periods) {
    StepPlayer p;
    p.play(SEQ, 3, 500);
    Got g = run(p, 500, 200, per);
    TEST_ASSERT_EQUAL_INT(per == 50 ? 2 : 3, g.n);  // 50 ms ticks jump over steps 0 and 1
    if (per == 50) {
      TEST_ASSERT_EQUAL_UINT16(200, g.value[1]);
      continue;
    }
    TEST_ASSERT_EQUAL_UINT16(100, g.value[0]);
    TEST_ASSERT_EQUAL_UINT16(0, g.value[1]);
    TEST_ASSERT_EQUAL_UINT16(200, g.value[2]);
    TEST_ASSERT_TRUE(g.at[1] >= 10 && g.at[1] < 10 + per);
    TEST_ASSERT_TRUE(g.at[2] >= 30 && g.at[2] < 30 + per);
  }
}

void test_skips_stale_steps() {
  StepPlayer p;
  p.play(SEQ, 3, 0);
  Step s;
  TEST_ASSERT_TRUE(p.update(45, s));
  TEST_ASSERT_EQUAL_UINT16(200, s.value);
  TEST_ASSERT_FALSE(p.update(46, s));
}

void test_ends_inactive() {
  StepPlayer p;
  p.play(SEQ, 3, 0);
  Step s;
  TEST_ASSERT_TRUE(p.update(59, s));
  TEST_ASSERT_TRUE(p.active());
  TEST_ASSERT_FALSE(p.update(60, s));
  TEST_ASSERT_FALSE(p.active());
  TEST_ASSERT_FALSE(p.update(70, s));
}

void test_jump_past_end() {
  StepPlayer p;
  p.play(SEQ, 3, 0);
  Step s;
  TEST_ASSERT_FALSE(p.update(5000, s));
  TEST_ASSERT_FALSE(p.active());
}

void test_replay_restarts() {
  StepPlayer p;
  Step s;
  p.play(SEQ, 3, 0);
  p.update(0, s);
  p.update(40, s);
  p.play(SEQ, 3, 100);
  TEST_ASSERT_TRUE(p.active());
  TEST_ASSERT_TRUE(p.update(100, s));
  TEST_ASSERT_EQUAL_UINT16(100, s.value);
}

void test_stop() {
  StepPlayer p;
  Step s;
  p.play(SEQ, 3, 0);
  p.update(0, s);
  p.stop();
  TEST_ASSERT_FALSE(p.active());
  TEST_ASSERT_FALSE(p.update(15, s));
}

void test_empty_sequence() {
  StepPlayer p;
  Step s;
  p.play(SEQ, 0, 0);
  TEST_ASSERT_FALSE(p.active());
  TEST_ASSERT_FALSE(p.update(0, s));
  p.play(nullptr, 3, 0);
  TEST_ASSERT_FALSE(p.active());
  TEST_ASSERT_FALSE(p.update(0, s));
  StepPlayer idle;
  TEST_ASSERT_FALSE(idle.active());
  TEST_ASSERT_FALSE(idle.update(0, s));
}

void test_wrap() {
  StepPlayer p;
  const uint32_t t0 = UINT32_MAX - 15;
  p.play(SEQ, 3, t0);
  Got g = run(p, t0, 100, 1);
  TEST_ASSERT_EQUAL_INT(3, g.n);
  TEST_ASSERT_EQUAL_UINT32(10, g.at[1]);
  TEST_ASSERT_EQUAL_UINT32(30, g.at[2]);
  TEST_ASSERT_FALSE(p.active());
}

static void check_total(const Step* s, uint8_t n, uint32_t lo, uint32_t hi, bool melody) {
  uint32_t total = 0;
  for (uint8_t i = 0; i < n; i++) {
    total += s[i].ms;
    if (melody)
      TEST_ASSERT_TRUE(s[i].value == 0 || (s[i].value >= 200 && s[i].value <= 4000));
    else
      TEST_ASSERT_TRUE(s[i].value <= 1);
    TEST_ASSERT_TRUE(s[i].ms > 0);
  }
  TEST_ASSERT_TRUE(total >= lo && total <= hi);
}

void test_jingles_data() {
  TEST_ASSERT_TRUE(jingles::TEA_READY_COUNT >= 6 && jingles::TEA_READY_COUNT <= 12);
  check_total(jingles::TEA_READY, jingles::TEA_READY_COUNT, 1200, 1800, true);
  uint8_t notes = 0, rests = 0;
  for (uint8_t i = 0; i < jingles::TEA_READY_COUNT; i++) {
    const uint16_t v = jingles::TEA_READY[i].value;
    if (v == 0) rests++;
    else {
      notes++;
      TEST_ASSERT_TRUE(v >= 500 && v <= 2100);
    }
  }
  TEST_ASSERT_TRUE(notes >= 6 && notes <= 10);
  TEST_ASSERT_TRUE(rests >= 1);
  check_total(jingles::BUZZ, jingles::BUZZ_COUNT, 300, 1500, false);
}

void test_jingle_plays_through() {
  StepPlayer p;
  p.play(jingles::TEA_READY, jingles::TEA_READY_COUNT, 0);
  int n = 0;
  Step s;
  for (uint32_t t = 0; t < 2000; t++)
    if (p.update(t, s)) n++;
  TEST_ASSERT_EQUAL_INT(jingles::TEA_READY_COUNT, n);
  TEST_ASSERT_FALSE(p.active());
}

int main() {
  UNITY_BEGIN();
  RUN_TEST(test_first_update_is_step0);
  RUN_TEST(test_rate_independent);
  RUN_TEST(test_skips_stale_steps);
  RUN_TEST(test_ends_inactive);
  RUN_TEST(test_jump_past_end);
  RUN_TEST(test_replay_restarts);
  RUN_TEST(test_stop);
  RUN_TEST(test_empty_sequence);
  RUN_TEST(test_wrap);
  RUN_TEST(test_jingles_data);
  RUN_TEST(test_jingle_plays_through);
  return UNITY_END();
}
