#include "Controls.h"
#include <unity.h>

void setUp() {}
void tearDown() {}

static const GestureEvent EVENTS[] = {GestureEvent::NONE, GestureEvent::SINGLE,
                                      GestureEvent::DOUBLE, GestureEvent::HOLD};

// Every button/gesture pair, listed out: rows are events, columns are buttons 0 and 1.
void test_every_pair() {
  const Control want[4][2] = {
      {Control::None, Control::None},      // NONE
      {Control::Primary, Control::Next},   // SINGLE
      {Control::Extra, Control::None},     // DOUBLE
      {Control::None, Control::Back},      // HOLD (A hold is reserved)
  };
  for (int e = 0; e < 4; ++e)
    for (uint8_t b = 0; b < 2; ++b)
      TEST_ASSERT_TRUE(controlFor(b, EVENTS[e]) == want[e][b]);
}

void test_other_buttons_do_nothing() {
  for (GestureEvent e : EVENTS) {
    TEST_ASSERT_TRUE(controlFor(2, e) == Control::None);
    TEST_ASSERT_TRUE(controlFor(255, e) == Control::None);
  }
}

void test_home_never_comes_from_a_gesture() {
  for (uint8_t b = 0; b < 3; ++b)
    for (GestureEvent e : EVENTS) TEST_ASSERT_TRUE(controlFor(b, e) != Control::Home);
}

int main() {
  UNITY_BEGIN();
  RUN_TEST(test_every_pair);
  RUN_TEST(test_other_buttons_do_nothing);
  RUN_TEST(test_home_never_comes_from_a_gesture);
  return UNITY_END();
}
