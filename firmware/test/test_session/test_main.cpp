#include "Session.h"
#include <unity.h>
#include <cstdint>

using E = SessionEvent;
using S = SessionState;

static const uint16_t STEEPS3[] = {20, 5, 30};
static const TeaDef TEA3 = {"Test", 95, STEEPS3, 3};
static const uint16_t ONE[] = {60};
static const TeaDef TEA1 = {"One", 90, ONE, 1};
static const uint16_t SHORT[] = {10, 4};
static const TeaDef TEAS = {"Short", 80, SHORT, 2};

#define EV(want, got) TEST_ASSERT_EQUAL_UINT8((uint8_t)(want), (uint8_t)(got))
#define ST(want, s) TEST_ASSERT_EQUAL_UINT8((uint8_t)(want), (uint8_t)(s).state())

static Session make(const TeaDef& t) {
  Session s;
  s.setTea(t);
  return s;
}

// Tick at a fixed period until a non-None event, returns it; t advances.
static E runUntilEvent(Session& s, uint32_t& t, uint32_t period, uint32_t limitMs) {
  for (uint32_t i = 0; i < limitMs; i += period) {
    t += period;
    E e = s.update(t);
    if (e != E::None && e != E::AlmostReady) return e;
  }
  return E::None;
}

void test_start() {
  Session s = make(TEA3);
  ST(S::Idle, s);
  TEST_ASSERT_EQUAL_UINT32(20000, s.remainingMs(5));
  TEST_ASSERT_EQUAL_UINT8(3, s.steepCount());
  EV(E::SteepStarted, s.start(1000));
  ST(S::Steeping, s);
  TEST_ASSERT_EQUAL_UINT32(20000, s.remainingMs(1000));
  TEST_ASSERT_EQUAL_UINT32(15000, s.remainingMs(6000));
  TEST_ASSERT_EQUAL_UINT16(20, s.steepSeconds());
}

void test_full_session() {
  Session s = make(TEA3);
  uint32_t t = 100;
  const uint16_t want[] = {20, 5, 30};
  for (int i = 0; i < 3; i++) {
    TEST_ASSERT_EQUAL_UINT8(i, s.steep());
    TEST_ASSERT_EQUAL_UINT16(want[i], s.steepSeconds());
    EV(E::SteepStarted, s.start(t));
    EV(E::SteepFinished, runUntilEvent(s, t, 100, 40000));
    ST(S::SteepDone, s);
    TEST_ASSERT_EQUAL_UINT32(0, s.remainingMs(t));
    TEST_ASSERT_EQUAL_UINT8(i, s.steep());
    t += 100000;  // sit on the finished screen
    if (i < 2) {
      EV(E::None, s.dismiss(t));
      ST(S::Between, s);
      TEST_ASSERT_EQUAL_UINT8(i + 1, s.steep());
      TEST_ASSERT_EQUAL_UINT32(uint32_t(want[i + 1]) * 1000, s.remainingMs(t));
    }
  }
  EV(E::SessionFinished, s.dismiss(t));
  ST(S::Done, s);
  TEST_ASSERT_EQUAL_UINT8(2, s.steep());
  EV(E::Ended, s.dismiss(t));
  ST(S::Idle, s);
  TEST_ASSERT_EQUAL_UINT8(0, s.steep());
  TEST_ASSERT_TRUE(s.tea() == &TEA3);
  EV(E::SteepStarted, s.start(t));  // a new session with the same tea
}

void test_pause_resume_exact() {
  Session s = make(TEA3);
  s.start(0);
  EV(E::Paused, s.togglePause(7000));
  ST(S::Paused, s);
  TEST_ASSERT_EQUAL_UINT32(13000, s.remainingMs(7000));
  TEST_ASSERT_EQUAL_UINT32(13000, s.remainingMs(900000));
  EV(E::None, s.update(900000));
  ST(S::Paused, s);
  EV(E::Resumed, s.togglePause(900000));
  TEST_ASSERT_EQUAL_UINT32(13000, s.remainingMs(900000));
  TEST_ASSERT_EQUAL_UINT32(10000, s.remainingMs(903000));
}

void test_pause_cycles_do_not_drift() {
  Session s = make(TEA3);
  s.start(0);
  uint32_t t = 1000;
  s.togglePause(t);  // 1000 elapsed
  for (int i = 0; i < 100; i++) {
    t += 123;
    s.togglePause(t);  // resume
    s.togglePause(t);  // pause again immediately
    t += 77;
  }
  TEST_ASSERT_EQUAL_UINT32(19000, s.remainingMs(t));
  s.togglePause(t);
  TEST_ASSERT_EQUAL_UINT32(19000, s.remainingMs(t));
  TEST_ASSERT_EQUAL_UINT32(18000, s.remainingMs(t + 1000));
}

void test_skip() {
  Session s = make(TEA3);
  s.start(0);
  EV(E::SteepFinished, s.skip(3000));
  ST(S::SteepDone, s);
  TEST_ASSERT_EQUAL_UINT32(0, s.remainingMs(3000));
  EV(E::None, s.update(60000));  // no second SteepFinished
  EV(E::None, s.dismiss(3000));
  s.start(4000);
  s.togglePause(5000);
  EV(E::SteepFinished, s.skip(6000));  // from Paused
  ST(S::SteepDone, s);
}

void test_end_from_each_state() {
  for (int target = 0; target < 6; target++) {
    Session s = make(TEA3);
    uint32_t t = 0;
    if (target >= 1) s.start(t);
    if (target == 2) s.togglePause(t + 1000);
    if (target == 3) s.skip(t);
    if (target == 4) { s.skip(t); s.dismiss(t); }
    if (target == 5) { s.skip(t); s.dismiss(t); s.start(t); s.skip(t); s.dismiss(t); s.start(t); s.skip(t); s.dismiss(t); }
    ST(target == 0 ? S::Idle : (S)target, s);
    E e = s.end();
    EV(target == 0 ? E::None : E::Ended, e);
    ST(S::Idle, s);
    TEST_ASSERT_EQUAL_UINT8(0, s.steep());
    TEST_ASSERT_TRUE(s.tea() == &TEA3);
    EV(E::SteepStarted, s.start(5000));
    TEST_ASSERT_EQUAL_UINT32(20000, s.remainingMs(5000));
  }
}

void test_last_steep() {
  Session s = make(TEA1);
  uint32_t t = 0;
  s.start(0);
  EV(E::SteepFinished, runUntilEvent(s, t, 1000, 70000));
  EV(E::SessionFinished, s.dismiss(0));
  ST(S::Done, s);
  EV(E::None, s.start(0));  // Done does not start
  EV(E::Ended, s.dismiss(0));
}

void test_tick_rate_independent() {
  const uint32_t periods[] = {1, 250};
  for (uint32_t p : periods) {
    Session s = make(TEA3);
    s.start(500);
    uint32_t t = 500;
    EV(E::SteepFinished, runUntilEvent(s, t, p, 30000));
    TEST_ASSERT_EQUAL_UINT32(20500, t);
  }
  Session s = make(TEA3);  // one late call, 5 s after the end
  s.start(500);
  EV(E::SteepFinished, s.update(25500));
  TEST_ASSERT_EQUAL_UINT32(0, s.remainingMs(25500));
  EV(E::None, s.update(25600));
  TEST_ASSERT_EQUAL_UINT32(0, s.remainingMs(99999));
}

void test_remaining_clamped_before_update() {
  Session s = make(TEA3);
  s.start(0);
  TEST_ASSERT_EQUAL_UINT32(0, s.remainingMs(25000));
  TEST_ASSERT_EQUAL_UINT32(0, s.remainingMs(0xFFFFFF00u));
}

void test_almost_ready_once() {
  Session s = make(TEA3);
  s.start(0);
  int almost = 0;
  uint32_t t = 0;
  E last = E::None;
  for (; t < 25000 && last != E::SteepFinished; t += 10) {
    last = s.update(t);
    if (last == E::AlmostReady) {
      almost++;
      TEST_ASSERT_EQUAL_UINT32(10000, t);
    }
  }
  TEST_ASSERT_EQUAL_INT(1, almost);
  TEST_ASSERT_EQUAL_UINT8((uint8_t)E::SteepFinished, (uint8_t)last);
}

void test_almost_ready_after_pause_and_next_steep() {
  Session s = make(TEA3);
  s.start(0);
  EV(E::AlmostReady, s.update(10000));
  s.togglePause(10500);
  s.togglePause(20000);
  EV(E::None, s.update(20000));  // not repeated after resume
  EV(E::SteepFinished, s.update(29500));
  s.dismiss(0);
  s.start(30000);  // 5 s steep: shorter than 10 s
  EV(E::None, s.update(30000));
  EV(E::SteepFinished, s.update(35000));
  s.dismiss(0);
  s.start(40000);  // 30 s steep: armed again
  EV(E::None, s.update(59999));
  EV(E::AlmostReady, s.update(60000));
}

void test_almost_ready_not_for_short_steeps() {
  Session s = make(TEAS);  // 10 s is not longer than 10 s
  s.start(0);
  for (uint32_t t = 0; t < 10000; t += 7) EV(E::None, s.update(t));
  EV(E::SteepFinished, s.update(10000));
  s.dismiss(0);
  s.start(20000);
  for (uint32_t t = 20000; t < 24000; t += 7) EV(E::None, s.update(t));
}

void test_late_update_crosses_both() {
  Session s = make(TEA3);
  s.start(0);
  EV(E::SteepFinished, s.update(30000));
  EV(E::None, s.update(30001));
}

int main() {
  UNITY_BEGIN();
  RUN_TEST(test_start);
  RUN_TEST(test_full_session);
  RUN_TEST(test_pause_resume_exact);
  RUN_TEST(test_pause_cycles_do_not_drift);
  RUN_TEST(test_skip);
  RUN_TEST(test_end_from_each_state);
  RUN_TEST(test_last_steep);
  RUN_TEST(test_tick_rate_independent);
  RUN_TEST(test_remaining_clamped_before_update);
  RUN_TEST(test_almost_ready_once);
  RUN_TEST(test_almost_ready_after_pause_and_next_steep);
  RUN_TEST(test_almost_ready_not_for_short_steeps);
  RUN_TEST(test_late_update_crosses_both);
  return UNITY_END();
}
