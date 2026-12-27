#include "UpdateRelease.h"
#include <unity.h>
#include <initializer_list>
#include <string>

void setUp() {}
void tearDown() {}

using update::parseRelease;
using update::Release;

static const std::string H64(64, 'a');

static std::string good(const std::string& nl = "\n") {
  return "tea-pet-update 1" + nl + "version v0.1.1" + nl + "size 1320528" + nl + "sha256 " + H64 + nl +
         "file firmware.bin" + nl;
}

static bool parse(const std::string& s, Release& r) { return parseRelease(s.data(), s.size(), r); }

static void assertZero(const Release& r) {
  const unsigned char* p = reinterpret_cast<const unsigned char*>(&r);
  for (size_t i = 0; i < sizeof r; i++) TEST_ASSERT_EQUAL_UINT8(0, p[i]);
}

static void assertBad(const std::string& s) {
  Release r;
  memset(&r, 0x5a, sizeof r);
  TEST_ASSERT_FALSE_MESSAGE(parse(s, r), s.c_str());
  assertZero(r);
}

void test_good() {
  Release r;
  TEST_ASSERT_TRUE(parse(good(), r));
  TEST_ASSERT_EQUAL_STRING("v0.1.1", r.version);
  TEST_ASSERT_EQUAL_UINT32(1320528, r.size);
  TEST_ASSERT_EQUAL_STRING(H64.c_str(), r.sha256);
  TEST_ASSERT_EQUAL_STRING("firmware.bin", r.file);
}

void test_crlf_and_no_final_newline() {
  Release r;
  TEST_ASSERT_TRUE(parse(good("\r\n"), r));
  std::string s = good();
  s.pop_back();
  TEST_ASSERT_TRUE(parse(s, r));
  s = good("\r\n");
  s.resize(s.size() - 2);
  TEST_ASSERT_TRUE(parse(s, r));
}

void test_not_nul_terminated() {
  const std::string s = good() + "garbage";
  Release r;
  TEST_ASSERT_TRUE(parseRelease(s.data(), good().size(), r));  // len cuts off the rest
  TEST_ASSERT_EQUAL_STRING("firmware.bin", r.file);
}

void test_any_order_and_unknown_keys() {
  const std::string s = "tea-pet-update 1\nfile a.bin\nnote hello world\nsha256 " + H64 +
                        "\nsize 5\nflag\nversion 1.2.3\n";
  Release r;
  TEST_ASSERT_TRUE(parse(s, r));
  TEST_ASSERT_EQUAL_STRING("1.2.3", r.version);
  TEST_ASSERT_EQUAL_UINT32(5, r.size);
}

void test_header() {
  assertBad("");
  assertBad("tea-pet-update 2\nversion v1.0.0\nsize 1\nsha256 " + H64 + "\nfile a\n");
  assertBad(" tea-pet-update 1\n" + good().substr(17));
  assertBad("tea-pet-update 1 \n" + good().substr(17));
  assertBad("Tea-pet-update 1\n" + good().substr(17));
  assertBad("version v0.1.1\ntea-pet-update 1\nsize 1\nsha256 " + H64 + "\nfile a\n");
  assertBad("tea-pet-update 1");
  Release r;
  TEST_ASSERT_FALSE(parseRelease(nullptr, 5, r));
  TEST_ASSERT_FALSE(parseRelease("x", 0, r));
}

void test_missing_and_duplicate() {
  const std::string h = "tea-pet-update 1\n";
  const std::string f[4] = {"version v0.1.1\n", "size 10\n", "sha256 " + H64 + "\n", "file a.bin\n"};
  for (int skip = 0; skip < 4; skip++) {
    std::string s = h;
    for (int i = 0; i < 4; i++)
      if (i != skip) s += f[i];
    assertBad(s);
  }
  for (int dup = 0; dup < 4; dup++) assertBad(good() + f[dup]);
}

void test_blank_and_spacing() {
  assertBad(good() + "\n");
  assertBad("tea-pet-update 1\n\n" + good().substr(17));
  assertBad("tea-pet-update 1\nversion  v0.1.1\nsize 1\nsha256 " + H64 + "\nfile a\n");
  assertBad("tea-pet-update 1\nversion v0.1.1 \nsize 1\nsha256 " + H64 + "\nfile a\n");
  assertBad("tea-pet-update 1\nversion\nsize 1\nsha256 " + H64 + "\nfile a\n");
  assertBad("tea-pet-update 1\nversion \nsize 1\nsha256 " + H64 + "\nfile a\n");
  assertBad("tea-pet-update 1\rversion v0.1.1\nsize 1\nsha256 " + H64 + "\nfile a\n");
  assertBad("tea-pet-update 1\nversion\tv0.1.1\nsize 1\nsha256 " + H64 + "\nfile a\n");
}

static std::string with(const std::string& key, const std::string& val) {
  std::string s = "tea-pet-update 1\n";
  const char* keys[4] = {"version", "size", "sha256", "file"};
  const std::string vals[4] = {"v0.1.1", "10", H64, "a.bin"};
  for (int i = 0; i < 4; i++) s += std::string(keys[i]) + " " + (key == keys[i] ? val : vals[i]) + "\n";
  return s;
}

void test_version_field() {
  Release r;
  TEST_ASSERT_TRUE(parse(with("version", "v10.20.30"), r));
  for (const char* v : {"v0.1.1-rc.1", "v0.1.1-3-gabc", "0.0.0-dev", "abc1234", "v1.2", "v1.2.3 x", "v00.1.1"})
    assertBad(with("version", v));
  assertBad(with("version", "v100000.100000.100000"));  // 21 chars, also oversized
  assertBad(with("version", "v1.2.3" + std::string(14, 'x')));
}

void test_size_field() {
  Release r;
  TEST_ASSERT_TRUE(parse(with("size", "4294967295"), r));
  TEST_ASSERT_EQUAL_UINT32(4294967295u, r.size);
  for (const char* v : {"0", "4294967296", "99999999999999999999", "-1", "+1", "1e3", "12 ", "0x10", "010", "1.5", "abc"})
    assertBad(with("size", v));
}

void test_sha_field() {
  assertBad(with("sha256", std::string(63, 'a')));
  assertBad(with("sha256", std::string(65, 'a')));
  assertBad(with("sha256", std::string(63, 'a') + "A"));
  assertBad(with("sha256", std::string(63, 'a') + "g"));
  Release r;
  TEST_ASSERT_TRUE(parse(with("sha256", "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"), r));
}

void test_file_field() {
  Release r;
  TEST_ASSERT_TRUE(parse(with("file", "tea_pet-1.2.bin"), r));
  TEST_ASSERT_TRUE(parse(with("file", std::string(31, 'x')), r));
  assertBad(with("file", std::string(32, 'x')));
  for (const char* v : {".hidden", "..", "../a.bin", "a/b.bin", "a\\b.bin", "a b", "a:b", "a%2e", "é.bin", "a;b"})
    assertBad(with("file", v));
}

void test_nul_and_stray_cr() {
  std::string s = good();
  s[s.find("firmware")] = '\0';
  assertBad(s);
  s = good();
  s.insert(s.find("1320528") + 2, "\r");
  assertBad(s);
  s = good() + std::string("note a\0b\n", 9);  // NUL in an ignored line still rejects
  assertBad(s);
}

void test_failure_does_not_keep_previous() {
  Release r;
  TEST_ASSERT_TRUE(parse(good(), r));
  TEST_ASSERT_FALSE(parse("tea-pet-update 1\n", r));
  assertZero(r);
}

int main() {
  UNITY_BEGIN();
  RUN_TEST(test_good);
  RUN_TEST(test_crlf_and_no_final_newline);
  RUN_TEST(test_not_nul_terminated);
  RUN_TEST(test_any_order_and_unknown_keys);
  RUN_TEST(test_header);
  RUN_TEST(test_missing_and_duplicate);
  RUN_TEST(test_blank_and_spacing);
  RUN_TEST(test_version_field);
  RUN_TEST(test_size_field);
  RUN_TEST(test_sha_field);
  RUN_TEST(test_file_field);
  RUN_TEST(test_nul_and_stray_cr);
  RUN_TEST(test_failure_does_not_keep_previous);
  return UNITY_END();
}
