#include "UiLayout.h"
#include <unity.h>

using namespace uilayout;

void setUp() {}
void tearDown() {}

static const uint8_t PIX[1] = {0};
static const uint16_t PAL[1] = {0};
static const uint8_t GLYPHS[2 * 5] = {0};
// 5x7 font cells, 2 glyphs.
static const FontDef FONT = {GLYPHS, "AB", 5, 7, 2};
static const UiTextStyle PLAIN = {1, 2, false, 2};
static const UiTextStyle EDGE = {1, 2, true, 2};

static UiElement blank(UiElementType t, UiRect r) {
  UiElement e{};
  e.type = t;
  e.rect = r;
  e.align = UiAlign::Left;
  e.style = e.sprite = e.focusSprite = e.slot = e.action = UI_NONE;
  e.scale = 0;
  return e;
}

static PetDef pet(uint16_t fw, uint16_t fh, uint8_t scale) {
  PetDef p{};
  p.sheet = SpriteSheet{PIX, PAL, fw, fh, 1, 1};
  p.scale = scale;
  return p;
}

static UiSprite spr(uint16_t w, uint16_t h, uint8_t l, uint8_t t, uint8_t r, uint8_t b) {
  return UiSprite{SpriteSheet{PIX, PAL, w, h, 1, 1}, l, t, r, b};
}

void test_rect_basic_types() {
  UiElement e = blank(UiElementType::Button, {10, 20, 30, 40});
  UiRect r = rect(e, nullptr);
  TEST_ASSERT_EQUAL(10, r.x);
  TEST_ASSERT_EQUAL(40, r.h);
}

void test_rect_pet() {
  PetDef p = pet(32, 24, 3);
  UiElement e = blank(UiElementType::Pet, {117, 156, 0, 0});
  UiRect r = rect(e, &p);  // 96 x 72, bottom-centre at (117,156)
  TEST_ASSERT_EQUAL(69, r.x);
  TEST_ASSERT_EQUAL(84, r.y);
  TEST_ASSERT_EQUAL(96, r.w);
  TEST_ASSERT_EQUAL(72, r.h);
  e.scale = 2;  // override
  r = rect(e, &p);
  TEST_ASSERT_EQUAL(64, r.w);
  TEST_ASSERT_EQUAL(48, r.h);
  TEST_ASSERT_EQUAL(85, r.x);
  TEST_ASSERT_EQUAL(108, r.y);
  r = rect(e, nullptr);
  TEST_ASSERT_TRUE(isEmpty(r));
}

void test_intersection_contains_clip() {
  UiRect a{0, 0, 10, 10}, b{5, 5, 10, 10}, c{10, 0, 5, 5};
  TEST_ASSERT_TRUE(intersects(a, b));
  TEST_ASSERT_FALSE(intersects(a, c));  // touching edges only
  UiRect i = intersection(a, b);
  TEST_ASSERT_EQUAL(5, i.x);
  TEST_ASSERT_EQUAL(5, i.w);
  TEST_ASSERT_FALSE(intersects(a, UiRect{3, 3, 0, 5}));
  TEST_ASSERT_TRUE(contains(a, 0, 0));
  TEST_ASSERT_TRUE(contains(a, 9, 9));
  TEST_ASSERT_FALSE(contains(a, 10, 5));
  TEST_ASSERT_FALSE(contains(a, -1, 5));
  UiRect k = clip(UiRect{-5, 220, 20, 30}, 234, 234);
  TEST_ASSERT_EQUAL(0, k.x);
  TEST_ASSERT_EQUAL(15, k.w);
  TEST_ASSERT_EQUAL(220, k.y);
  TEST_ASSERT_EQUAL(14, k.h);
  TEST_ASSERT_TRUE(isEmpty(clip(UiRect{300, 0, 10, 10}, 234, 234)));
}

void test_hit_test_topmost() {
  UiElement els[4] = {blank(UiElementType::Text, {0, 0, 100, 100}),
                      blank(UiElementType::Button, {10, 10, 50, 50}),
                      blank(UiElementType::Button, {30, 30, 50, 50}),
                      blank(UiElementType::Sprite, {0, 0, 200, 200})};
  UiScreen s{els, 4, false, 0};
  TEST_ASSERT_EQUAL(1, hitTest(s, 15, 15));
  TEST_ASSERT_EQUAL(2, hitTest(s, 40, 40));  // overlap: later wins
  TEST_ASSERT_EQUAL(-1, hitTest(s, 150, 150));  // sprite is not a button
  TEST_ASSERT_EQUAL(-1, hitTest(s, 0, 0));
  UiScreen empty{els, 0, false, 0};
  TEST_ASSERT_EQUAL(-1, hitTest(empty, 15, 15));
}

void test_focus_order() {
  UiElement els[5] = {blank(UiElementType::Text, {}), blank(UiElementType::Button, {}),
                      blank(UiElementType::Pet, {}), blank(UiElementType::Button, {}),
                      blank(UiElementType::Button, {})};
  UiScreen s{els, 5, false, 0};
  TEST_ASSERT_EQUAL(1, firstFocus(s));
  TEST_ASSERT_EQUAL(3, nextFocus(s, 1));
  TEST_ASSERT_EQUAL(4, nextFocus(s, 3));
  TEST_ASSERT_EQUAL(1, nextFocus(s, 4));   // wraps
  TEST_ASSERT_EQUAL(1, nextFocus(s, -1));
  TEST_ASSERT_EQUAL(1, nextFocus(s, 0));   // from a non-button
  TEST_ASSERT_EQUAL(3, nextFocus(s, 2));
  TEST_ASSERT_EQUAL(1, nextFocus(s, 99));
  TEST_ASSERT_EQUAL(3, prevFocus(s, 4));
  TEST_ASSERT_EQUAL(1, prevFocus(s, 3));
  TEST_ASSERT_EQUAL(4, prevFocus(s, 1));   // wraps
  TEST_ASSERT_EQUAL(4, prevFocus(s, -1));
  UiScreen none{els, 1, false, 0};
  TEST_ASSERT_EQUAL(-1, firstFocus(none));
  TEST_ASSERT_EQUAL(-1, nextFocus(none, -1));
  TEST_ASSERT_EQUAL(-1, prevFocus(none, 0));
  UiScreen empty{els, 0, false, 0};
  TEST_ASSERT_EQUAL(-1, firstFocus(empty));
  UiScreen one{els + 1, 1, false, 0};
  TEST_ASSERT_EQUAL(0, nextFocus(one, 0));
  TEST_ASSERT_EQUAL(0, prevFocus(one, 0));
}

void test_text_x_and_y() {
  // "AB" at scale 2: (5+1)*2*2 - 2 = 22 wide.
  UiElement e = blank(UiElementType::Text, {10, 50, 100, 14});
  e.align = UiAlign::Left;
  TEST_ASSERT_EQUAL(10, textX(e, PLAIN, FONT, "AB"));
  e.align = UiAlign::Right;
  TEST_ASSERT_EQUAL(10 + 100 - 22, textX(e, PLAIN, FONT, "AB"));
  e.align = UiAlign::Center;
  TEST_ASSERT_EQUAL(10 + 39, textX(e, PLAIN, FONT, "AB"));
  TEST_ASSERT_EQUAL(10 + 50, textX(e, PLAIN, FONT, ""));  // empty centres at the middle
  TEST_ASSERT_EQUAL(10 + 50, textX(e, PLAIN, FONT, nullptr));
  // Outlined: rect is grown by scale (2) on each side.
  e.align = UiAlign::Left;
  TEST_ASSERT_EQUAL(12, textX(e, EDGE, FONT, "AB"));
  e.align = UiAlign::Right;
  TEST_ASSERT_EQUAL(10 + 100 - 2 - 22, textX(e, EDGE, FONT, "AB"));
  e.align = UiAlign::Center;
  TEST_ASSERT_EQUAL(12 + (96 - 22) / 2, textX(e, EDGE, FONT, "AB"));
  // Height 7*2 = 14 fits exactly (plain); outlined rect of 18 puts glyphs at +2.
  TEST_ASSERT_EQUAL(50, textY(e, PLAIN, FONT));
  e.rect.h = 18;
  TEST_ASSERT_EQUAL(52, textY(e, EDGE, FONT));
}

void test_nine_plan_no_borders() {
  UiSprite sp = spr(16, 8, 0, 0, 0, 0);
  SlicePiece out[9];
  TEST_ASSERT_EQUAL(1, ninePlan(sp, UiRect{5, 6, 99, 99}, 3, out));
  TEST_ASSERT_EQUAL(16, out[0].src.w);
  TEST_ASSERT_EQUAL(48, out[0].dst.w);
  TEST_ASSERT_EQUAL(24, out[0].dst.h);
  TEST_ASSERT_EQUAL(5, out[0].dst.x);
}

void test_nine_plan_full() {
  UiSprite sp = spr(10, 8, 2, 1, 3, 2);  // centre 5 x 5
  SlicePiece out[9];
  const int n = ninePlan(sp, UiRect{100, 50, 60, 40}, 2, out);
  TEST_ASSERT_EQUAL(9, n);
  // Top-left corner: src (0,0,2,1), dst (100,50,4,2).
  TEST_ASSERT_EQUAL(0, out[0].src.x);
  TEST_ASSERT_EQUAL(2, out[0].src.w);
  TEST_ASSERT_EQUAL(1, out[0].src.h);
  TEST_ASSERT_EQUAL(100, out[0].dst.x);
  TEST_ASSERT_EQUAL(4, out[0].dst.w);
  TEST_ASSERT_EQUAL(2, out[0].dst.h);
  // Top edge: src (2,0,5,1), dst (104,50,60-4-6=50,2).
  TEST_ASSERT_EQUAL(2, out[1].src.x);
  TEST_ASSERT_EQUAL(5, out[1].src.w);
  TEST_ASSERT_EQUAL(104, out[1].dst.x);
  TEST_ASSERT_EQUAL(50, out[1].dst.w);
  // Top-right: src x 7, dst x 154 width 6.
  TEST_ASSERT_EQUAL(7, out[2].src.x);
  TEST_ASSERT_EQUAL(154, out[2].dst.x);
  TEST_ASSERT_EQUAL(6, out[2].dst.w);
  // Centre: src (2,1,5,5), dst (104,52,50,40-2-4=34).
  TEST_ASSERT_EQUAL(1, out[4].src.y);
  TEST_ASSERT_EQUAL(5, out[4].src.h);
  TEST_ASSERT_EQUAL(52, out[4].dst.y);
  TEST_ASSERT_EQUAL(34, out[4].dst.h);
  // Bottom-right: src (7,6,3,2), dst (154,86,6,4): ends at the target's corner.
  TEST_ASSERT_EQUAL(6, out[8].src.y);
  TEST_ASSERT_EQUAL(2, out[8].src.h);
  TEST_ASSERT_EQUAL(86, out[8].dst.y);
  TEST_ASSERT_EQUAL(160, out[8].dst.x + out[8].dst.w);
  TEST_ASSERT_EQUAL(90, out[8].dst.y + out[8].dst.h);
}

void test_nine_plan_small_and_degenerate() {
  SlicePiece out[9];
  // Horizontal-only borders: 3 pieces.
  UiSprite bar = spr(6, 4, 2, 0, 2, 0);
  TEST_ASSERT_EQUAL(3, ninePlan(bar, UiRect{0, 0, 30, 8}, 1, out));
  TEST_ASSERT_EQUAL(26, out[1].dst.w);
  TEST_ASSERT_EQUAL(8, out[1].dst.h);  // no vertical borders: the one row band fills the target
  // Target narrower than the borders: corners shrink, no middle piece.
  UiSprite box = spr(10, 10, 4, 4, 4, 4);
  const int n = ninePlan(box, UiRect{0, 0, 6, 20}, 1, out);
  TEST_ASSERT_EQUAL(6, n);  // left/right columns x top/centre?/bottom rows, no middle column
  TEST_ASSERT_EQUAL(3, out[0].dst.w);
  TEST_ASSERT_EQUAL(3, out[1].dst.w);
  TEST_ASSERT_EQUAL(3, out[1].dst.x);
  // Empty target gives nothing; borders larger than the sprite are clamped.
  TEST_ASSERT_EQUAL(0, ninePlan(box, UiRect{0, 0, 0, 5}, 1, out));
  UiSprite big = spr(4, 4, 9, 9, 9, 9);
  TEST_ASSERT_EQUAL(1, ninePlan(big, UiRect{0, 0, 20, 20}, 1, out));
}

int main() {
  UNITY_BEGIN();
  RUN_TEST(test_rect_basic_types);
  RUN_TEST(test_rect_pet);
  RUN_TEST(test_intersection_contains_clip);
  RUN_TEST(test_hit_test_topmost);
  RUN_TEST(test_focus_order);
  RUN_TEST(test_text_x_and_y);
  RUN_TEST(test_nine_plan_no_borders);
  RUN_TEST(test_nine_plan_full);
  RUN_TEST(test_nine_plan_small_and_degenerate);
  return UNITY_END();
}
