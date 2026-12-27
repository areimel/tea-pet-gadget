#pragma once
#include <stddef.h>
#include <stdint.h>
#include <string.h>
#include "UpdateVersion.h"

// The release note a website publishes next to its firmware. Pure: no Arduino or hardware includes,
// no heap. The input is untrusted and not NUL-terminated.
//   tea-pet-update 1
//   version v0.1.1
//   size 1320528
//   sha256 <64 lowercase hex>
//   file firmware.bin
// First line exact; the other keys in any order, one space, LF or CRLF, last newline optional.
// Unknown keys are ignored. A missing, duplicate, empty, oversized or malformed field fails.
namespace update {

struct Release {
  char version[20];
  uint32_t size;
  char sha256[65];
  char file[32];
};

namespace detail {

inline bool same(const char* s, size_t n, const char* lit) { return strlen(lit) == n && memcmp(s, lit, n) == 0; }

inline bool fileChar(char c) {
  return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '.' || c == '_' ||
         c == '-';
}

// Copies v[0..n) into dst (capacity cap incl. NUL). False when empty or too long.
inline bool copyField(char* dst, size_t cap, const char* v, size_t n) {
  if (n == 0 || n >= cap) return false;
  memcpy(dst, v, n);
  dst[n] = '\0';
  return true;
}

inline bool parseSize(const char* v, size_t n, uint32_t& out) {
  if (n == 0 || v[0] == '0') return false;  // positive, no leading zero
  uint64_t x = 0;
  for (size_t i = 0; i < n; i++) {
    if (v[i] < '0' || v[i] > '9') return false;
    x = x * 10 + uint64_t(v[i] - '0');
    if (x > 0xFFFFFFFFull) return false;
  }
  out = uint32_t(x);
  return true;
}

// Sets one known field; `seen` bit per field rejects duplicates. Unknown keys return true.
inline bool setField(Release& r, uint8_t& seen, const char* k, size_t kn, const char* v, size_t vn) {
  int bit = same(k, kn, "version") ? 1 : same(k, kn, "size") ? 2 : same(k, kn, "sha256") ? 4 : same(k, kn, "file") ? 8 : 0;
  if (!bit) return true;
  if (seen & bit) return false;
  seen |= uint8_t(bit);
  switch (bit) {
    case 1: {
      if (!copyField(r.version, sizeof r.version, v, vn)) return false;
      const Version p = parseVersion(r.version);
      return p.valid && !p.prerelease && p.commits == 0;
    }
    case 2: return parseSize(v, vn, r.size);
    case 4:
      if (vn != 64) return false;
      for (size_t i = 0; i < vn; i++)
        if (!((v[i] >= '0' && v[i] <= '9') || (v[i] >= 'a' && v[i] <= 'f'))) return false;
      return copyField(r.sha256, sizeof r.sha256, v, vn);
    default:
      if (vn == 0 || v[0] == '.') return false;
      for (size_t i = 0; i < vn; i++)
        if (!fileChar(v[i])) return false;
      return copyField(r.file, sizeof r.file, v, vn);
  }
}

}  // namespace detail

// On failure `out` is left zeroed.
inline bool parseRelease(const char* text, size_t len, Release& out) {
  memset(&out, 0, sizeof out);
  if (!text) return false;
  Release r;
  memset(&r, 0, sizeof r);
  uint8_t seen = 0;
  bool first = true;
  size_t pos = 0;
  while (pos < len) {
    const char* line = text + pos;
    size_t n = 0;
    while (pos + n < len && line[n] != '\n') n++;
    pos += n + 1;  // past the LF (or the end)
    if (n > 0 && line[n - 1] == '\r') n--;
    if (memchr(line, '\0', n) || memchr(line, '\r', n)) return false;
    if (first) {
      if (!detail::same(line, n, "tea-pet-update 1")) return false;
      first = false;
      continue;
    }
    if (n == 0) return false;
    const char* sp = static_cast<const char*>(memchr(line, ' ', n));
    const size_t kn = sp ? size_t(sp - line) : n;
    const char* v = sp ? sp + 1 : line + n;
    const size_t vn = sp ? n - kn - 1 : 0;
    if (!detail::setField(r, seen, line, kn, v, vn)) return false;
  }
  if (first || seen != 15) return false;
  out = r;
  return true;
}

}  // namespace update
