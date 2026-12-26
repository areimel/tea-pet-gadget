#include "PixelText.h"
#include <unity.h>

// Two 5x3 glyphs, one byte per row (low 3 bits unused).
static const uint8_t BITS5[] = {
    0b10000000, 0b01000000, 0b00001000,  // 'A'
    0b11111000, 0b00000000, 0b00100000,  // '1'
};
static const FontDef F5 = {BITS5, "A1", 5, 3, 2};

// Two 10x2 glyphs, two bytes per row: proves the ceil(cellW / 8) row rule.
static const uint8_t BITS10[] = {
    0x80, 0x00, 0x00, 0x40,  // glyph 0: (0,0) and (9,1)
    0x00, 0x80, 0xFF, 0xC0,  // glyph 1: (8,0) and whole row 1
};
static const FontDef F10 = {BITS10, "XY", 10, 2, 2};

void test_glyph_lookup() {
  TEST_ASSERT_EQUAL_INT(0, pixeltext::glyphIndex(F5, 'A'));
  TEST_ASSERT_EQUAL_INT(1, pixeltext::glyphIndex(F5, '1'));
  TEST_ASSERT_EQUAL_INT(0, pixeltext::glyphIndex(F5, 'a'));
  TEST_ASSERT_EQUAL_INT(-1, pixeltext::glyphIndex(F5, ' '));
  TEST_ASSERT_EQUAL_INT(-1, pixeltext::glyphIndex(F5, 'z'));
  TEST_ASSERT_EQUAL_INT(-1, pixeltext::glyphIndex(F5, '\0'));
}

// A font with lowercase of its own keeps the case; without it the capital stands in.
void test_lowercase_glyph_preferred() {
  static const FontDef mixed = {BITS5, "Aa", 5, 3, 2};
  TEST_ASSERT_EQUAL_INT(0, pixeltext::glyphIndex(mixed, 'A'));
  TEST_ASSERT_EQUAL_INT(1, pixeltext::glyphIndex(mixed, 'a'));
}

void test_widths() {
  TEST_ASSERT_EQUAL_INT(0, pixeltext::textWidth(F5, nullptr));
  TEST_ASSERT_EQUAL_INT(0, pixeltext::textWidth(F5, ""));
  TEST_ASSERT_EQUAL_INT(5, pixeltext::textWidth(F5, "A"));
  TEST_ASSERT_EQUAL_INT(23, pixeltext::textWidth(F5, "A1 ?"));  // 4 * 6 - 1 = 23
}

void test_widths_scale_spacing() {
  TEST_ASSERT_EQUAL_INT(10, pixeltext::textWidth(F5, "A", 2));
  TEST_ASSERT_EQUAL_INT(2 * 6 * 2 - 2, pixeltext::textWidth(F5, "A1", 2));
  TEST_ASSERT_EQUAL_INT(2 * 7 - 2, pixeltext::textWidth(F5, "AA", 1, 2));
  TEST_ASSERT_EQUAL_INT(5, pixeltext::textWidth(F5, "A", 1, 0));
  TEST_ASSERT_EQUAL_INT(10, pixeltext::textWidth(F5, "AA", 1, 0));
  // Spaces and unknown characters advance like any other.
  TEST_ASSERT_EQUAL_INT(pixeltext::textWidth(F5, "AAA"), pixeltext::textWidth(F5, "A A"));
  TEST_ASSERT_EQUAL_INT(pixeltext::textWidth(F5, "AAA"), pixeltext::textWidth(F5, "A~A"));
}

void test_height_and_advance() {
  TEST_ASSERT_EQUAL_INT(3, pixeltext::textHeight(F5));
  TEST_ASSERT_EQUAL_INT(9, pixeltext::textHeight(F5, 3));
  TEST_ASSERT_EQUAL_INT(6, pixeltext::advance(F5));
  TEST_ASSERT_EQUAL_INT(14, pixeltext::advance(F5, 2, 2));
}

void test_glyph_pixel_width5() {
  TEST_ASSERT_TRUE(pixeltext::glyphPixel(F5, 0, 0, 0));
  TEST_ASSERT_FALSE(pixeltext::glyphPixel(F5, 0, 1, 0));
  TEST_ASSERT_TRUE(pixeltext::glyphPixel(F5, 0, 1, 1));
  TEST_ASSERT_TRUE(pixeltext::glyphPixel(F5, 0, 4, 2));
  TEST_ASSERT_FALSE(pixeltext::glyphPixel(F5, 0, 3, 2));
  for (int x = 0; x < 5; ++x) TEST_ASSERT_TRUE(pixeltext::glyphPixel(F5, 1, x, 0));
  TEST_ASSERT_TRUE(pixeltext::glyphPixel(F5, 1, 2, 2));
  TEST_ASSERT_FALSE(pixeltext::glyphPixel(F5, 1, 2, 1));
}

void test_glyph_pixel_width10() {
  TEST_ASSERT_TRUE(pixeltext::glyphPixel(F10, 0, 0, 0));
  TEST_ASSERT_FALSE(pixeltext::glyphPixel(F10, 0, 8, 0));
  TEST_ASSERT_TRUE(pixeltext::glyphPixel(F10, 0, 9, 1));
  TEST_ASSERT_FALSE(pixeltext::glyphPixel(F10, 0, 1, 1));
  TEST_ASSERT_TRUE(pixeltext::glyphPixel(F10, 1, 8, 0));
  TEST_ASSERT_FALSE(pixeltext::glyphPixel(F10, 1, 9, 0));
  for (int x = 0; x < 10; ++x) TEST_ASSERT_TRUE(pixeltext::glyphPixel(F10, 1, x, 1));
}

void test_glyph_pixel_out_of_range() {
  TEST_ASSERT_FALSE(pixeltext::glyphPixel(F5, -1, 0, 0));
  TEST_ASSERT_FALSE(pixeltext::glyphPixel(F5, 2, 0, 0));
  TEST_ASSERT_FALSE(pixeltext::glyphPixel(F5, 0, 5, 0));
  TEST_ASSERT_FALSE(pixeltext::glyphPixel(F5, 0, 0, 3));
  TEST_ASSERT_FALSE(pixeltext::glyphPixel(F5, 0, -1, 0));
}

void setUp() {}
void tearDown() {}

int main() {
  UNITY_BEGIN();
  RUN_TEST(test_glyph_lookup);
  RUN_TEST(test_lowercase_glyph_preferred);
  RUN_TEST(test_widths);
  RUN_TEST(test_widths_scale_spacing);
  RUN_TEST(test_height_and_advance);
  RUN_TEST(test_glyph_pixel_width5);
  RUN_TEST(test_glyph_pixel_width10);
  RUN_TEST(test_glyph_pixel_out_of_range);
  return UNITY_END();
}
