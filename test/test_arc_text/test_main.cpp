#include "ArcText.h"
#include <initializer_list>
#include <math.h>
#include <unity.h>

using namespace arctext;

void setUp() {}
void tearDown() {}

// 5x7 cells: L is a bar on the left plus a foot (asymmetric both ways), X is solid.
static const uint8_t GLYPHS[2 * 7] = {
    0x80, 0x80, 0x80, 0x80, 0x80, 0x80, 0xF8,  // L
    0xF8, 0xF8, 0xF8, 0xF8, 0xF8, 0xF8, 0xF8,  // X
};
static const FontDef FONT = {GLYPHS, "LX", 5, 7, 2};
static const float PI_F = 3.14159265f;
static const float RADIUS = 100.0f;

static Arc arc(const char* text, float angle, bool outline = false) {
  return Arc{&FONT, text, angle, RADIUS, outline};
}

struct Stats {
  int ink = 0, outline = 0;
  double cx = 0, cy = 0;  // mean position of ink
};

static Stats scan(const Arc& a) {
  Stats s;
  for (int y = 0; y < 234; ++y)
    for (int x = 0; x < 234; ++x) {
      const Pixel p = sample(a, x, y);
      if (p == Pixel::Ink) { ++s.ink; s.cx += x + 0.5; s.cy += y + 0.5; }
      if (p == Pixel::Outline) ++s.outline;
    }
  if (s.ink) { s.cx /= s.ink; s.cy /= s.ink; }
  return s;
}

void test_upright_at_top_not_mirrored() {
  const Arc a = arc("L", 0);
  // Stem top-left: above centre, left of the middle, in the glyph's upper rows.
  TEST_ASSERT_EQUAL(Pixel::Ink, sample(a, 114, 12));
  // The same height on the right is the empty part of the L.
  TEST_ASSERT_EQUAL(Pixel::None, sample(a, 119, 12));
  // The foot runs along the bottom (inner edge), so it reaches the right side there.
  TEST_ASSERT_EQUAL(Pixel::Ink, sample(a, 118, 16));
  // Nothing mirrored below centre.
  TEST_ASSERT_EQUAL(Pixel::None, sample(a, 114, 222));
  const Stats s = scan(a);
  TEST_ASSERT_TRUE(s.cy < 117);
  TEST_ASSERT_TRUE(fabs(s.cx - 117) < 6);
}

void test_tops_point_outward() {
  // Stem pixels (the rows above the foot) must sit farther from the centre than the foot only.
  const Arc a = arc("L", 0);
  int footOnlyFar = 0;
  for (int y = 0; y < 234; ++y)
    for (int x = 0; x < 234; ++x)
      if (sample(a, x, y) == Pixel::Ink && x > 116) {  // right of the stem: foot only
        const float r = hypotf(x + 0.5f - CENTER, y + 0.5f - CENTER);
        if (r > RADIUS + 2) ++footOnlyFar;
      }
  TEST_ASSERT_EQUAL(0, footOnlyFar);
}

void test_left_and_right_of_centre() {
  const Stats l = scan(arc("LX", -PI_F / 4));
  const Stats r = scan(arc("LX", PI_F / 4));
  TEST_ASSERT_TRUE(l.ink > 0 && r.ink > 0);
  TEST_ASSERT_TRUE(l.cx < 117 && l.cy < 117);
  TEST_ASSERT_TRUE(r.cx > 117 && r.cy < 117);
  // The centre of the ink lies in the requested direction.
  TEST_ASSERT_FLOAT_WITHIN(0.08f, -PI_F / 4, atan2f(float(l.cx - 117), float(117 - l.cy)));
  TEST_ASSERT_FLOAT_WITHIN(0.08f, PI_F / 4, atan2f(float(r.cx - 117), float(117 - r.cy)));
}

void test_reading_order_is_clockwise() {
  // "LX": the thin L is first, so it is on the left (anticlockwise side); X on the right.
  int left = 0, right = 0;
  const Arc a = arc("LX", 0);
  for (int y = 0; y < 117; ++y)
    for (int x = 0; x < 234; ++x)
      if (sample(a, x, y) == Pixel::Ink) (x < 117 ? left : right)++;
  TEST_ASSERT_TRUE(left > 0);
  TEST_ASSERT_TRUE(right > 2 * left);
}

void test_stays_in_the_band() {
  const Arc a = arc("LXLX", 0.7f, true);
  int seen = 0;
  for (int y = 0; y < 234; ++y)
    for (int x = 0; x < 234; ++x)
      if (sample(a, x, y) != Pixel::None) {
        ++seen;
        const float r = hypotf(x + 0.5f - CENTER, y + 0.5f - CENTER);
        TEST_ASSERT_TRUE(r >= RADIUS - 1.0f - 1e-3f);
        TEST_ASSERT_TRUE(r <= RADIUS + 7 + 1.0f + 1e-3f);
      }
  TEST_ASSERT_TRUE(seen > 0);
}

void test_outline_surrounds_but_never_replaces_ink() {
  const Arc on = arc("LX", 0.3f, true), off = arc("LX", 0.3f, false);
  int outline = 0;
  for (int y = 0; y < 234; ++y)
    for (int x = 0; x < 234; ++x) {
      const Pixel p = sample(on, x, y), q = sample(off, x, y);
      TEST_ASSERT_TRUE(q != Pixel::Outline);
      if (q == Pixel::Ink) TEST_ASSERT_EQUAL(Pixel::Ink, p);
      if (p == Pixel::Ink) TEST_ASSERT_EQUAL(Pixel::Ink, q);
      if (p == Pixel::Outline) {
        ++outline;
        TEST_ASSERT_EQUAL(Pixel::None, q);
      }
    }
  TEST_ASSERT_TRUE(outline > 0);
  TEST_ASSERT_EQUAL(0, scan(off).outline);
}

void test_empty_and_null() {
  TEST_ASSERT_EQUAL(0, scan(arc("", 0, true)).ink);
  TEST_ASSERT_EQUAL(0, scan(arc(nullptr, 0, true)).ink);
  Arc nf = arc("LX", 0, true);
  nf.font = nullptr;
  const Stats s = scan(nf);
  TEST_ASSERT_EQUAL(0, s.ink + s.outline);
  TEST_ASSERT_EQUAL(0, scan(arc("??", 0, true)).ink);  // characters the font lacks draw nothing
}

void test_lowercase_equals_uppercase() {
  const Arc u = arc("LXL", 1.1f, true), l = arc("lxl", 1.1f, true);
  for (int y = 0; y < 234; ++y)
    for (int x = 0; x < 234; ++x) TEST_ASSERT_EQUAL(sample(u, x, y), sample(l, x, y));
}

void test_bent_ink_count_close_to_flat() {
  // Two solid cells: 2 * 35 flat pixels.
  const int flat = 70;
  for (float ang : {0.0f, 0.8f, -2.0f, 3.0f}) {
    const int n = scan(arc("XX", ang)).ink;
    TEST_ASSERT_INT_WITHIN(flat * 0.2, flat, n);
  }
}

int main() {
  UNITY_BEGIN();
  RUN_TEST(test_upright_at_top_not_mirrored);
  RUN_TEST(test_tops_point_outward);
  RUN_TEST(test_left_and_right_of_centre);
  RUN_TEST(test_reading_order_is_clockwise);
  RUN_TEST(test_stays_in_the_band);
  RUN_TEST(test_outline_surrounds_but_never_replaces_ink);
  RUN_TEST(test_empty_and_null);
  RUN_TEST(test_lowercase_equals_uppercase);
  RUN_TEST(test_bent_ink_count_close_to_flat);
  return UNITY_END();
}
