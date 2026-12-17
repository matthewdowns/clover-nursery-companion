#include "Sensirion.h"

namespace clover::sensirion {

uint8_t crc8(const uint8_t* data, size_t length) {
  uint8_t crc = 0xFF;
  for (size_t i = 0; i < length; ++i) {
    crc ^= data[i];
    for (uint8_t bit = 0; bit < 8; ++bit) crc = (crc & 0x80) ? uint8_t((crc << 1) ^ 0x31) : uint8_t(crc << 1);
  }
  return crc;
}

size_t frame(uint16_t command, const uint16_t* args, size_t count, uint8_t* out) {
  size_t n = 0;
  out[n++] = uint8_t(command >> 8);
  out[n++] = uint8_t(command);
  for (size_t i = 0; i < count; ++i) {
    out[n] = uint8_t(args[i] >> 8);
    out[n + 1] = uint8_t(args[i]);
    out[n + 2] = crc8(out + n, 2);
    n += 3;
  }
  return n;
}

bool words(const uint8_t* data, size_t count, uint16_t* out) {
  for (size_t i = 0; i < count; ++i, data += 3) {
    if (crc8(data, 2) != data[2]) return false;
    out[i] = uint16_t(data[0] << 8 | data[1]);
  }
  return true;
}

}  // namespace clover::sensirion
