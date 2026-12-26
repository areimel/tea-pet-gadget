#include "UpdateVersion.h"
#include <unity.h>
#include <initializer_list>

void setUp() {}
void tearDown() {}

using update::newer;
using update::parseVersion;
using update::Version;

void test_plain() {
  for (const char* s : {"v0.1.0", "0.1.0"}) {
    Version v = parseVersion(s);
    TEST_ASSERT_TRUE(v.valid);
    TEST_ASSERT_EQUAL(0, v.major);
    TEST_ASSERT_EQUAL(1, v.minor);
    TEST_ASSERT_EQUAL(0, v.patch);
    TEST_ASSERT_EQUAL(0, v.commits);
    TEST_ASSERT_FALSE(v.prerelease);
  }
  Version v = parseVersion("v65535.65535.65535");
  TEST_ASSERT_TRUE(v.valid);
  TEST_ASSERT_EQUAL(65535, v.patch);
}

void test_describe_commits() {
  Version v = parseVersion("v0.1.0-5-gabc1234");
  TEST_ASSERT_TRUE(v.valid);
  TEST_ASSERT_EQUAL(5, v.commits);
  TEST_ASSERT_FALSE(v.prerelease);
  TEST_ASSERT_EQUAL(1, v.minor);
}

void test_prerelease() {
  Version v = parseVersion("v1.0.0-rc.1");
  TEST_ASSERT_TRUE(v.valid);
  TEST_ASSERT_TRUE(v.prerelease);
  TEST_ASSERT_EQUAL(0, v.commits);
  v = parseVersion("0.0.0-dev");
  TEST_ASSERT_TRUE(v.valid);
  TEST_ASSERT_TRUE(v.prerelease);
}

void test_invalid() {
  for (const char* s : {static_cast<const char*>(nullptr), "", "abc1234", "v", "v1", "v1.2", "v1.2.", "v1.2.3.4", "1.2.x", "v1.2.3 ",
                        "v1.2.3x", "v1.2.3-", "v1.2.3-5-g", "v1.2.3-5-gxyz", "v01.2.3", "v1.02.3", "v1.2.03",
                        "v65536.0.0", "v1.99999999999.0", "v-1.2.3", "vv1.2.3", " v1.2.3", "v1.2.3\n",
                        "v1.2.3-5-gabc-dirty", "v1.2.3-a b"})
    TEST_ASSERT_FALSE_MESSAGE(parseVersion(s).valid, s ? s : "(null)");
  TEST_ASSERT_TRUE(parseVersion("v0.0.0").valid);  // single zero is fine
}

void test_commit_overflow() {
  TEST_ASSERT_FALSE(parseVersion("v1.2.3-65536-gabc").valid);
  TEST_ASSERT_EQUAL(65535, parseVersion("v1.2.3-65535-gabc").commits);
}

void test_newer_basic() {
  TEST_ASSERT_TRUE(newer("v0.1.1", "v0.1.0"));
  TEST_ASSERT_TRUE(newer("0.2.0", "v0.1.9"));
  TEST_ASSERT_TRUE(newer("v1.0.0", "v0.99.99"));
  TEST_ASSERT_FALSE(newer("v0.1.0", "v0.1.0"));
  TEST_ASSERT_FALSE(newer("v0.1.0", "0.1.0"));
  TEST_ASSERT_FALSE(newer("v0.1.0", "v0.1.1"));
  TEST_ASSERT_FALSE(newer("v0.9.0", "v1.0.0"));
}

void test_newer_describe_installed() {
  TEST_ASSERT_FALSE(newer("v0.1.0", "v0.1.0-5-gabc1234"));  // installed is past the tag
  TEST_ASSERT_TRUE(newer("v0.1.1", "v0.1.0-5-gabc1234"));
}

void test_newer_prerelease_installed() {
  TEST_ASSERT_TRUE(newer("v1.0.0", "v1.0.0-rc.1"));
  TEST_ASSERT_TRUE(newer("v0.0.1", "0.0.0-dev"));
  TEST_ASSERT_TRUE(newer("v0.0.0", "0.0.0-dev"));
  TEST_ASSERT_FALSE(newer("v0.9.0", "v1.0.0-rc.1"));
}

void test_newer_candidate_must_be_stable() {
  TEST_ASSERT_FALSE(newer("v2.0.0-rc.1", "v1.0.0"));
  TEST_ASSERT_FALSE(newer("v2.0.0-1-gabc", "v1.0.0"));
  TEST_ASSERT_FALSE(newer("2.0.0-dev", "v1.0.0"));
}

void test_newer_invalid() {
  TEST_ASSERT_FALSE(newer("v1.0.0", "abc1234"));
  TEST_ASSERT_FALSE(newer("abc1234", "v0.1.0"));
  TEST_ASSERT_FALSE(newer(nullptr, "v0.1.0"));
  TEST_ASSERT_FALSE(newer("v1.0.0", nullptr));
}

int main() {
  UNITY_BEGIN();
  RUN_TEST(test_plain);
  RUN_TEST(test_describe_commits);
  RUN_TEST(test_prerelease);
  RUN_TEST(test_invalid);
  RUN_TEST(test_commit_overflow);
  RUN_TEST(test_newer_basic);
  RUN_TEST(test_newer_describe_installed);
  RUN_TEST(test_newer_prerelease_installed);
  RUN_TEST(test_newer_candidate_must_be_stable);
  RUN_TEST(test_newer_invalid);
  return UNITY_END();
}
