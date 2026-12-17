// SHA-256 and HMAC-SHA256, small and portable, so the board and the simulator run the same code.
// Checked against the NIST and RFC 4231 test vectors in tests/v2/updates.cpp. Pure logic.
#pragma once
#include <stddef.h>
#include <stdint.h>

namespace clover {

class Sha256 {
 public:
  Sha256() { reset(); }
  void reset();
  void update(const uint8_t* data, size_t length);
  void finish(uint8_t digest[32]);

 private:
  void block(const uint8_t* data);
  uint32_t state_[8];
  uint8_t buffer_[64];
  uint64_t length_;
  size_t used_;
};

void hmacSha256(const uint8_t* key, size_t keyLength, const uint8_t* const parts[], const size_t lengths[],
                size_t count, uint8_t out[32]);

// True if equal, taking the same time wherever they differ.
bool sameBytes(const uint8_t* a, const uint8_t* b, size_t length);

}  // namespace clover
