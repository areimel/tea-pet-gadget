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

void test_wrap_during_steep() {
  Session s = make(TEA3);
  uint32_t t0 = 0xFFFFFFFFu - 4000;
  s.start(t0);
  TEST_ASSERT_EQUAL_UINT32(16000, s.remainingMs(t0 + 4000));
  TEST_ASSERT_EQUAL_UINT32(10000, s.remainingMs(t0 + 10000));  // wrapped
  EV(E::AlmostReady, s.update(t0 + 10000));
  EV(E::None, s.update(t0 + 19999));
  EV(E::SteepFinished, s.update(t0 + 20000));
}

void test_wrap_during_pause_and_idle() {
  Session s = make(TEA3);
  uint32_t t0 = 0xFFFFFFFFu - 3000;
  s.start(t0);
  s.togglePause(t0 + 2000);  // 2 s elapsed
  EV(E::None, s.update(t0 + 9000));
  s.togglePause(t0 + 9000);  // resumed after the wrap
  TEST_ASSERT_EQUAL_UINT32(18000, s.remainingMs(t0 + 9000));
  EV(E::SteepFinished, s.update(t0 + 9000 + 18000));
  // Between: sits for a long time across a wrap, then starts correctly.
  s.dismiss(0);
  uint32_t t1 = 0xFFFF0000u;
  uint32_t t2 = t1 + 0x20000000u + 12345u;  // wrapped
  TEST_ASSERT_EQUAL_UINT32(5000, s.remainingMs(t2));
  EV(E::None, s.update(t2));
  EV(E::SteepStarted, s.start(t2));
  TEST_ASSERT_EQUAL_UINT32(5000, s.remainingMs(t2));
  EV(E::SteepFinished, s.update(t2 + 5000));
  // SteepDone for a long time across the wrap.
  EV(E::None, s.dismiss(t2 + 0xF0000000u));
  EV(E::SteepStarted, s.start(t2 + 0xF0000000u));
  TEST_ASSERT_EQUAL_UINT32(30000, s.remainingMs(t2 + 0xF0000000u));
}

void test_long_pause_across_wrap() {
  Session s = make(TEA3);
  s.start(1000000);
  s.togglePause(1005000);
  uint32_t resume = 1005000u + 0x80000000u + 0x7FFFFFFFu;  // wraps nearly a full turn
  s.togglePause(resume);
  TEST_ASSERT_EQUAL_UINT32(15000, s.remainingMs(resume));
  EV(E::SteepFinished, s.update(resume + 15000));
}

void test_no_tea() {
  Session s;
  TEST_ASSERT_TRUE(s.tea() == nullptr);
  TEST_ASSERT_EQUAL_UINT8(0, s.steepCount());
  TEST_ASSERT_EQUAL_UINT16(0, s.steepSeconds());
  TEST_ASSERT_EQUAL_UINT32(0, s.remainingMs(0));
  EV(E::None, s.start(0));
  EV(E::None, s.togglePause(0));
  EV(E::None, s.skip(0));
  EV(E::None, s.dismiss(0));
  EV(E::None, s.end());
  EV(E::None, s.update(0));
  ST(S::Idle, s);
}

void test_set_tea_ignored_mid_session() {
  Session s = make(TEA3);
  s.start(0);
  s.setTea(TEA1);
  TEST_ASSERT_TRUE(s.tea() == &TEA3);
  s.togglePause(10);
  s.setTea(TEA1);
  s.skip(10);
  s.setTea(TEA1);
  s.dismiss(10);
  s.setTea(TEA1);
  TEST_ASSERT_TRUE(s.tea() == &TEA3);
  TEST_ASSERT_EQUAL_UINT8(1, s.steep());
  s.end();
  s.setTea(TEA1);
  TEST_ASSERT_TRUE(s.tea() == &TEA1);
  TEST_ASSERT_EQUAL_UINT8(1, s.steepCount());
}

// Wrong-state calls return None and change nothing.
static void expectUnchanged(const Session& s, S st, uint8_t steep) {
  ST(st, s);
  TEST_ASSERT_EQUAL_UINT8(steep, s.steep());
}

void test_wrong_state_calls() {
  Session s = make(TEA3);
  // Idle
  EV(E::None, s.togglePause(0));
  EV(E::None, s.skip(0));
  EV(E::None, s.dismiss(0));
  EV(E::None, s.end());
  EV(E::None, s.update(99999));
  expectUnchanged(s, S::Idle, 0);
  // Steeping
  s.start(0);
  EV(E::None, s.start(5));
  EV(E::None, s.dismiss(5));
  expectUnchanged(s, S::Steeping, 0);
  TEST_ASSERT_EQUAL_UINT32(20000 - 5, s.remainingMs(5));  // start() did not restart it
  // Paused
  s.togglePause(5);
  EV(E::None, s.start(9));
  EV(E::None, s.dismiss(9));
  EV(E::None, s.update(99999));
  expectUnchanged(s, S::Paused, 0);
  TEST_ASSERT_EQUAL_UINT32(20000 - 5, s.remainingMs(99999));
  s.togglePause(5);
  // SteepDone
  s.skip(6);
  EV(E::None, s.start(7));
  EV(E::None, s.togglePause(7));
  EV(E::None, s.skip(7));
  EV(E::None, s.update(99999));
  expectUnchanged(s, S::SteepDone, 0);
  s.dismiss(8);
  // Between
  EV(E::None, s.togglePause(9));
  EV(E::None, s.skip(9));
  EV(E::None, s.dismiss(9));
  EV(E::None, s.update(99999));
  expectUnchanged(s, S::Between, 1);
  // Done
  s.start(10); s.skip(10); s.dismiss(10); s.start(11); s.skip(11);
  EV(E::SessionFinished, s.dismiss(11));
  EV(E::None, s.start(12));
  EV(E::None, s.togglePause(12));
  EV(E::None, s.skip(12));
  EV(E::None, s.update(99999));
  expectUnchanged(s, S::Done, 2);
}

int main() {
  UNITY_BEGIN();
  RUN_TEST(test_wrap_during_steep);
  RUN_TEST(test_wrap_during_pause_and_idle);
  RUN_TEST(test_long_pause_across_wrap);
  RUN_TEST(test_no_tea);
  RUN_TEST(test_set_tea_ignored_mid_session);
  RUN_TEST(test_wrong_state_calls);
  return UNITY_END();
}
