// The sides of a breast feed, as its entry stores them.
#pragma once
#include "Record.h"

namespace clover {

constexpr uint8_t fieldSides = 16;  // Of a breast feed
constexpr uint8_t maxSides = 32;

inline size_t putVarint(uint8_t* out, uint32_t v) {
  size_t n = 0;
  for (; v >= 0x80; v >>= 7) out[n++] = uint8_t(v) | 0x80;
  out[n++] = uint8_t(v);
  return n;
}

inline bool takeVarint(const uint8_t*& p, const uint8_t* end, uint32_t& v) {
  v = 0;
  for (int shift = 0; p < end && shift < 35; shift += 7) {
    v |= uint32_t(*p & 0x7F) << shift;
    if (!(*p++ & 0x80)) return true;
  }
  return false;
}

// A breast feed's segments. Stored as, for each: varint (seconds after `at` << 1 | right), then a
// varint: 0 while it's open, or its length plus one.
struct Sides {
  struct Side {
    uint32_t at;
    uint32_t end;  // 0 while it's open
    bool right;
  };
  Side side[maxSides];
  uint8_t count = 0;

  bool read(const Field& field, uint32_t start) {
    count = 0;
    if (!field.bytes) return false;
    const uint8_t* p = field.data;
    const uint8_t* end = p + field.value;
    while (p < end) {
      uint32_t offset, lasted;
      if (count == maxSides || !takeVarint(p, end, offset) || !takeVarint(p, end, lasted)) return false;
      Side& s = side[count++];
      s.right = offset & 1;
      s.at = start + (offset >> 1);
      s.end = lasted ? s.at + lasted - 1 : 0;
    }
    return true;
  }
  // False if it's more than can be stored.
  bool write(Draft& out) const {
    if (!count) {
      out.drop(fieldSides);
      return true;
    }
    uint8_t bytes[maxSides * 10];
    size_t n = 0;
    for (uint8_t i = 0; i < count; ++i) {
      if (side[i].at - out.at > uint32_t(INT32_MAX)) return false;
      n += putVarint(bytes + n, (side[i].at - out.at) << 1 | (side[i].right ? 1 : 0));
      n += putVarint(bytes + n, side[i].end ? side[i].end - side[i].at + 1 : 0);
    }
    return out.set(fieldSides, bytes, n);
  }
  // In order, never two at once, and only the last may be open.
  bool sound(uint32_t start) const {
    uint32_t from = start;
    for (uint8_t i = 0; i < count; ++i) {
      if (side[i].at < from || (side[i].end ? side[i].end < side[i].at : i + 1 < count)) return false;
      from = side[i].end;
    }
    return true;
  }
  bool open() const { return count && !side[count - 1].end; }
};

}  // namespace clover
