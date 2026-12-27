#pragma once
#include <stdint.h>
#include <stddef.h>

// Version strings from `git describe --tags --always`. Pure: no Arduino or hardware includes, no heap.
//   v0.1.0 / 0.1.0           plain
//   v0.1.0-5-gabc1234        5 commits after v0.1.0 (`commits`)
//   v1.0.0-rc.1, 0.0.0-dev   prerelease: older than the same plain version
//   abc1234                  a bare hash: invalid
namespace update {

struct Version {
  uint16_t major, minor, patch;
  uint16_t commits;
  bool prerelease;
  bool valid;
};

namespace detail {

inline bool digit(char c) { return c >= '0' && c <= '9'; }
inline bool hex(char c) { return digit(c) || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F'); }

// Reads a decimal uint16 at `p`: no leading zeros (except "0" itself), no overflow.
inline bool number(const char*& p, uint16_t& out) {
  if (!digit(*p)) return false;
  if (*p == '0' && digit(p[1])) return false;
  uint32_t v = 0;
  while (digit(*p)) {
    v = v * 10 + uint32_t(*p++ - '0');
    if (v > 65535) return false;
  }
  out = uint16_t(v);
  return true;
}

// "-<digits>-g<hex>" to the end of the string: a git describe commit count.
inline bool describeSuffix(const char* p, uint16_t& commits) {
  if (*p++ != '-') return false;
  if (!number(p, commits)) return false;
  if (p[0] != '-' || p[1] != 'g' || !hex(p[2])) return false;
  for (p += 2; *p; p++)
    if (!hex(*p)) return false;
  return true;
}

// "-<digits>-g..." is meant as a describe suffix: if it did not parse as one it is malformed, not a prerelease.
inline bool describeShaped(const char* p) {
  if (*p++ != '-' || !digit(*p)) return false;
  while (digit(*p)) p++;
  return p[0] == '-' && p[1] == 'g';
}

inline bool prereleaseSuffix(const char* p) {  // "-" then [0-9A-Za-z.-]+
  if (*p++ != '-' || !*p) return false;
  for (; *p; p++) {
    const char c = *p;
    if (!(digit(c) || (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c == '.' || c == '-')) return false;
  }
  return true;
}

}  // namespace detail

inline Version parseVersion(const char* text) {
  Version v = {0, 0, 0, 0, false, false};
  if (!text) return v;
  const char* p = text;
  if (*p == 'v') p++;
  if (!detail::number(p, v.major) || *p++ != '.') return Version{0, 0, 0, 0, false, false};
  if (!detail::number(p, v.minor) || *p++ != '.') return Version{0, 0, 0, 0, false, false};
  if (!detail::number(p, v.patch)) return Version{0, 0, 0, 0, false, false};
  if (*p) {
    if (detail::describeSuffix(p, v.commits)) {
      // commits set
    } else if (!detail::describeShaped(p) && detail::prereleaseSuffix(p)) {
      v.prerelease = true;
    } else {
      return Version{0, 0, 0, 0, false, false};
    }
  }
  v.valid = true;
  return v;
}

// True when `candidate` is a plain stable vX.Y.Z that is later than what is installed. A prerelease
// is older than the same plain version; a build N commits past a tag is newer than that tag.
inline bool newer(const char* candidate, const char* installed) {
  const Version c = parseVersion(candidate);
  const Version i = parseVersion(installed);
  if (!c.valid || !i.valid || c.prerelease || c.commits != 0) return false;
  if (c.major != i.major) return c.major > i.major;
  if (c.minor != i.minor) return c.minor > i.minor;
  if (c.patch != i.patch) return c.patch > i.patch;
  return i.prerelease;  // same triple: only a prerelease is older than the plain version
}

}  // namespace update
