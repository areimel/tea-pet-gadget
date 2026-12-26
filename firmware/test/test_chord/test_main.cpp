#include "Chord.h"
#include <unity.h>

void setUp() {}
void tearDown() {}

// Two gestures (assigned as on the device: only A has a double) and a chord, driven
// together in 10 ms ticks.
struct Rig {
  Gesture a{25, 250, 650}, b{25, 250, 650};
  Chord chord;
  uint32_t now = 0;
  GestureEvent ea = GestureEvent::NONE, eb = GestureEvent::NONE;
  int fired = 0, events = 0;  // chord firings; SINGLE/DOUBLE/HOLD seen on either button

  Rig() {
    a.setAssigned(true, true);
    b.setAssigned(false, true);
    a.reset(false, 0);
    b.reset(false, 0);
  }
  // Like main.cpp: gestures first, then the chord; while it is latched cancel both and drop
  // their events.
  void tick(bool pa, bool pb) {
    now += 10;
    ea = a.update(pa, now);
    eb = b.update(pb, now);
    if (chord.update(a, b)) ++fired;
    if (chord.latched()) {
      a.cancel();
      b.cancel();
      return;
    }
    if (ea != GestureEvent::NONE) ++events;
    if (eb != GestureEvent::NONE) ++events;
  }
  void run(bool pa, bool pb, uint32_t ms) {
    for (uint32_t t = 0; t < ms; t += 10) tick(pa, pb);
  }
};

void test_fires_once_when_both_down() {
  Rig r;
  r.run(false, false, 50);
  r.run(true, true, 500);
  TEST_ASSERT_EQUAL(1, r.fired);
  r.run(false, false, 600);
  TEST_ASSERT_EQUAL(1, r.fired);
}

void test_staggered_presses_fire_once() {
  Rig r;
  r.run(false, false, 50);
  r.run(true, false, 300);  // A first, B within the hold time
  TEST_ASSERT_EQUAL(0, r.fired);
  r.run(true, true, 300);
  TEST_ASSERT_EQUAL(1, r.fired);
  r.run(false, false, 600);
  TEST_ASSERT_EQUAL(1, r.fired);
}

void test_no_fire_when_a_hold_already_fired() {
  Rig r;
  r.run(false, false, 50);
  r.run(false, true, 800);  // B held: HOLD fired
  TEST_ASSERT_TRUE(r.b.holdFired());
  r.run(true, true, 500);   // A joins
  TEST_ASSERT_EQUAL(0, r.fired);
  r.run(true, false, 300);  // B let go, A still down: still nothing
  r.run(true, true, 300);   // B again, same press of A
  TEST_ASSERT_EQUAL(0, r.fired);
}

void test_no_fire_later_in_the_same_press() {
  Rig r;
  r.run(false, false, 50);
  r.run(true, true, 100);  // hold has not fired when both go down: it fires
  TEST_ASSERT_EQUAL(1, r.fired);
  Rig q;
  q.run(false, false, 50);
  q.run(true, false, 800);  // A held first
  q.run(true, true, 100);
  q.run(true, true, 800);
  TEST_ASSERT_EQUAL(0, q.fired);
}

void test_needs_both_released_to_rearm() {
  Rig r;
  r.run(false, false, 50);
  r.run(true, true, 100);
  TEST_ASSERT_EQUAL(1, r.fired);
  r.run(true, false, 100);  // release only B
  r.run(true, true, 100);   // press it again
  TEST_ASSERT_EQUAL(1, r.fired);
  r.run(false, false, 100);  // both up together
  r.run(true, true, 100);
  TEST_ASSERT_EQUAL(2, r.fired);
}

void test_reset_with_buttons_down() {
  Rig r;
  r.a.reset(true, 0);  // both already down at boot
  r.b.reset(true, 0);
  r.run(true, true, 100);   // never seen released: disarmed from the start
  TEST_ASSERT_EQUAL(0, r.fired);
  r.run(false, false, 100);
  r.run(true, true, 100);
  TEST_ASSERT_EQUAL(1, r.fired);
  r.chord.reset();          // reset while both are down
  r.run(true, true, 100);
  r.run(true, false, 100);
  r.run(true, true, 100);
  TEST_ASSERT_EQUAL(1, r.fired);
}

void test_fresh_chord_is_disarmed() {
  Chord c;
  Gesture a(25, 250, 650), b(25, 250, 650);
  a.reset(true, 0);
  b.reset(true, 0);
  a.update(true, 100);
  b.update(true, 100);
  TEST_ASSERT_TRUE(a.pressed() && b.pressed());
  TEST_ASSERT_FALSE(c.update(a, b));
}

void test_cancel_leaves_no_events_on_release() {
  Rig r;
  r.run(false, false, 50);
  r.run(true, true, 100);
  TEST_ASSERT_EQUAL(1, r.fired);
  r.run(false, false, 1000);
  TEST_ASSERT_EQUAL(0, r.events);
}

void test_cancel_after_long_chord_press() {
  Rig r;
  r.run(false, false, 50);
  r.run(true, true, 2000);  // held far past the hold time: no HOLD either
  r.run(false, false, 1000);
  TEST_ASSERT_EQUAL(1, r.fired);
  TEST_ASSERT_EQUAL(0, r.events);
}

// A is tapped (single pending), then A+B inside the double window: no SINGLE, no DOUBLE.
void test_pending_single_of_a_is_dropped() {
  Rig r;
  r.run(false, false, 50);
  r.run(true, false, 60);
  r.run(false, false, 60);  // A released: single is pending
  r.run(true, true, 100);   // A again with B, inside the 250 ms window
  TEST_ASSERT_EQUAL(1, r.fired);
  r.run(false, false, 1000);
  TEST_ASSERT_EQUAL(0, r.events);
}

// After A+B, letting one button go and pressing it again while the other stays down is silent;
// once both are up, a tap counts again.
void test_one_button_again_during_the_chord_is_silent() {
  for (int which = 0; which < 2; ++which) {
    Rig r;
    r.run(false, false, 50);
    r.run(true, true, 100);
    r.run(which == 0, which == 1, 100);
    r.run(true, true, 100);
    r.run(which == 0, which == 1, 1000);  // and no hold from the one kept down
    r.run(false, false, 600);
    TEST_ASSERT_EQUAL(1, r.fired);
    TEST_ASSERT_EQUAL(0, r.events);
    r.run(which == 0, which == 1, 100);
    r.run(false, false, 600);
    TEST_ASSERT_EQUAL(1, r.events);
  }
}

int main() {
  UNITY_BEGIN();
  RUN_TEST(test_fires_once_when_both_down);
  RUN_TEST(test_staggered_presses_fire_once);
  RUN_TEST(test_no_fire_when_a_hold_already_fired);
  RUN_TEST(test_no_fire_later_in_the_same_press);
  RUN_TEST(test_needs_both_released_to_rearm);
  RUN_TEST(test_reset_with_buttons_down);
  RUN_TEST(test_fresh_chord_is_disarmed);
  RUN_TEST(test_cancel_leaves_no_events_on_release);
  RUN_TEST(test_cancel_after_long_chord_press);
  RUN_TEST(test_pending_single_of_a_is_dropped);
  RUN_TEST(test_one_button_again_during_the_chord_is_silent);
  return UNITY_END();
}
