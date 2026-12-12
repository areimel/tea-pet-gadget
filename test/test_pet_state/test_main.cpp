#include "PetState.h"
#include <unity.h>
#include <cstring>

using P = PetState;
using S = SessionState;

static const uint16_t STEEPS[] = {30, 5, 20};
static const TeaDef TEA = {"Test", 95, STEEPS, 3};

static void expect(P want, const Session& s, bool asleep = false) {
  TEST_ASSERT_EQUAL_UINT8((uint8_t)want, (uint8_t)petstate::of(s.state(), s.almostReady(), asleep));
}

void test_full_session() {
  Session s;
  s.setTea(TEA);
  expect(P::Idle, s);
  s.start(0);
  expect(P::Brewing, s);
  for (uint32_t t = 0; t <= 19000; t += 500) s.update(t);
  expect(P::Brewing, s);
  s.update(20000);  // 10 s left of 30
  TEST_ASSERT_TRUE(s.almostReady());
  expect(P::AlmostReady, s);
  s.update(30000);
  TEST_ASSERT_EQUAL_UINT8((uint8_t)S::SteepDone, (uint8_t)s.state());
  expect(P::TeaReady, s);  // almost flag still set: must not matter
  s.dismiss(30000);
  expect(P::Idle, s);  // Between
  s.start(31000);
  expect(P::Brewing, s);  // flag cleared by start
  s.update(36000);        // 5 s steep done
  expect(P::TeaReady, s);
  s.dismiss(36000);
  s.start(37000);
  s.update(57000);
  expect(P::TeaReady, s);
  s.dismiss(57000);
  expect(P::SessionDone, s);
  s.dismiss(57000);  // ends
  expect(P::Idle, s);
}

void test_pause_and_end() {
  Session s;
  s.setTea(TEA);
  s.start(0);
  s.togglePause(1000);
  expect(P::Idle, s);
  expect(P::Sleeping, s, true);
  s.togglePause(2000);
  expect(P::Brewing, s);
  s.update(21000);
  expect(P::AlmostReady, s);
  s.togglePause(22000);
  expect(P::Idle, s);  // paused: not almost-ready display
  s.end();
  expect(P::Idle, s);
}

void test_skip_leaves_almost_set() {
  Session s;
  s.setTea(TEA);
  s.start(0);
  s.update(25000);
  s.skip(26000);
  expect(P::TeaReady, s);
  expect(P::TeaReady, s, true);
}

void test_asleep_each_state() {
  const bool a = true;
  TEST_ASSERT_EQUAL_UINT8((uint8_t)P::Sleeping, (uint8_t)petstate::of(S::Idle, false, a));
  TEST_ASSERT_EQUAL_UINT8((uint8_t)P::Sleeping, (uint8_t)petstate::of(S::Paused, false, a));
  TEST_ASSERT_EQUAL_UINT8((uint8_t)P::Sleeping, (uint8_t)petstate::of(S::Between, false, a));
  TEST_ASSERT_EQUAL_UINT8((uint8_t)P::Brewing, (uint8_t)petstate::of(S::Steeping, false, a));
  TEST_ASSERT_EQUAL_UINT8((uint8_t)P::AlmostReady, (uint8_t)petstate::of(S::Steeping, true, a));
  TEST_ASSERT_EQUAL_UINT8((uint8_t)P::TeaReady, (uint8_t)petstate::of(S::SteepDone, true, a));
  TEST_ASSERT_EQUAL_UINT8((uint8_t)P::SessionDone, (uint8_t)petstate::of(S::Done, false, a));
  TEST_ASSERT_EQUAL_UINT8((uint8_t)P::Idle, (uint8_t)petstate::of(S::Idle, true, false));
}

static PetStateDef STATES[PET_STATE_COUNT];

static PetDef makePet() {
  for (auto& d : STATES) d = PetStateDef{PET_ANIM_NONE, PetMotion::None};
  PetDef p{};
  p.animationCount = 4;
  p.idle = 2;
  p.states = STATES;
  return p;
}

void test_resolve_defined() {
  PetDef p = makePet();
  STATES[uint8_t(P::Idle)] = {1, PetMotion::None};
  STATES[uint8_t(P::Brewing)] = {3, PetMotion::Hop};
  PetStateDef d = petstate::resolve(p, P::Brewing);
  TEST_ASSERT_EQUAL_UINT8(3, d.animation);
  TEST_ASSERT_EQUAL_UINT8((uint8_t)PetMotion::Hop, (uint8_t)d.motion);
}

void test_resolve_undefined_falls_back_to_idle_entry() {
  PetDef p = makePet();
  STATES[uint8_t(P::Idle)] = {1, PetMotion::Pace};
  PetStateDef d = petstate::resolve(p, P::Poked);
  TEST_ASSERT_EQUAL_UINT8(1, d.animation);
  TEST_ASSERT_EQUAL_UINT8((uint8_t)PetMotion::Pace, (uint8_t)d.motion);
}

void test_resolve_bad_index_falls_back() {
  PetDef p = makePet();
  STATES[uint8_t(P::Idle)] = {0, PetMotion::None};
  STATES[uint8_t(P::Sleeping)] = {4, PetMotion::Hop};  // == animationCount
  PetStateDef d = petstate::resolve(p, P::Sleeping);
  TEST_ASSERT_EQUAL_UINT8(0, d.animation);
  TEST_ASSERT_EQUAL_UINT8((uint8_t)PetMotion::None, (uint8_t)d.motion);
  d = petstate::resolve(p, P::Count);  // out of range state
  TEST_ASSERT_EQUAL_UINT8(0, d.animation);
}

void test_resolve_idle_entry_invalid_uses_pet_idle() {
  PetDef p = makePet();
  STATES[uint8_t(P::Idle)] = {PET_ANIM_NONE, PetMotion::Hop};
  PetStateDef d = petstate::resolve(p, P::Brewing);
  TEST_ASSERT_EQUAL_UINT8(2, d.animation);
  TEST_ASSERT_EQUAL_UINT8((uint8_t)PetMotion::None, (uint8_t)d.motion);
}

void test_resolve_null_states() {
  PetDef p = makePet();
  p.states = nullptr;
  PetStateDef d = petstate::resolve(p, P::TeaReady);
  TEST_ASSERT_EQUAL_UINT8(2, d.animation);
  TEST_ASSERT_EQUAL_UINT8((uint8_t)PetMotion::None, (uint8_t)d.motion);
}

void test_names() {
  TEST_ASSERT_EQUAL_STRING("idle", petstate::name(P::Idle));
  TEST_ASSERT_EQUAL_STRING("brewing", petstate::name(P::Brewing));
  TEST_ASSERT_EQUAL_STRING("almost_ready", petstate::name(P::AlmostReady));
  TEST_ASSERT_EQUAL_STRING("tea_ready", petstate::name(P::TeaReady));
  TEST_ASSERT_EQUAL_STRING("session_done", petstate::name(P::SessionDone));
  TEST_ASSERT_EQUAL_STRING("sleeping", petstate::name(P::Sleeping));
  TEST_ASSERT_EQUAL_STRING("poked", petstate::name(P::Poked));
  TEST_ASSERT_EQUAL_STRING("?", petstate::name(P::Count));
}

int main() {
  UNITY_BEGIN();
  RUN_TEST(test_full_session);
  RUN_TEST(test_pause_and_end);
  RUN_TEST(test_skip_leaves_almost_set);
  RUN_TEST(test_asleep_each_state);
  RUN_TEST(test_resolve_defined);
  RUN_TEST(test_resolve_undefined_falls_back_to_idle_entry);
  RUN_TEST(test_resolve_bad_index_falls_back);
  RUN_TEST(test_resolve_idle_entry_invalid_uses_pet_idle);
  RUN_TEST(test_resolve_null_states);
  RUN_TEST(test_names);
  return UNITY_END();
}
