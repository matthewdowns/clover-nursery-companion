// Records and files made by hand for tests, so they can hold what this firmware would never write.
#pragma once
#include <assert.h>
#include <vector>
#include "store/CareLog.h"

namespace handmade {

using Bytes = std::vector<uint8_t>;
constexpr uint32_t at = 1798000000;

inline void varint(Bytes& out, uint64_t v) {
  for (; v >= 0x80; v >>= 7) out.push_back(uint8_t(v) | 0x80);
  out.push_back(uint8_t(v));
}

// `numbers` is a list of field number, value, field number, value...
inline Bytes record(uint8_t kind, uint64_t id, uint32_t step, const std::vector<uint64_t>& numbers,
                    uint8_t flags = 0) {
  Bytes body = {kind, flags};
  for (int i = 0; i < 8; ++i) body.push_back(uint8_t(id >> (8 * i)));
  for (int i = 0; i < 4; ++i) body.push_back(uint8_t(at >> (8 * i)));
  body.push_back(0);  // Zone
  body.push_back(1);  // Person
  varint(body, 1);    // Phone
  varint(body, step);
  for (size_t i = 0; i < numbers.size(); i += 2) {
    varint(body, numbers[i] << 1);
    varint(body, numbers[i + 1]);
  }
  Bytes out = {0xC5};
  varint(out, body.size());
  out.insert(out.end(), body.begin(), body.end());
  const uint32_t sum = clover::crc32(out.data(), out.size());
  for (int i = 0; i < 4; ++i) out.push_back(uint8_t(sum >> (8 * i)));
  return out;
}

inline void append(clover::Flash& files, const char* name, const Bytes& bytes) {
  clover::FlashFile file(files);
  assert(file.open(name, LFS_O_CREAT | LFS_O_WRONLY | LFS_O_APPEND) && file.append(bytes.data(), bytes.size()));
  assert(file.close());
}

}  // namespace handmade
