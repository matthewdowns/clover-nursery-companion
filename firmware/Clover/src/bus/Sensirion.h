// Sensirion's I²C framing: 16-bit commands and data words, each data word followed by a CRC-8.
// Pure logic, so host tests can check it.
#pragma once
#include <stddef.h>
#include <stdint.h>

namespace clover::sensirion {

// CRC-8: polynomial 0x31, starting value 0xFF, no reflection, no final XOR. crc8({0xBE, 0xEF}) == 0x92.
uint8_t crc8(const uint8_t* data, size_t length);

// Writes the command, then each argument word with its CRC. `out` needs 2 + 3 × count bytes.
// Returns the number of bytes written.
size_t frame(uint16_t command, const uint16_t* args, size_t count, uint8_t* out);

// Reads `count` words of 3 bytes each (MSB, LSB, CRC). Returns false if any CRC is wrong.
bool words(const uint8_t* data, size_t count, uint16_t* out);

}  // namespace clover::sensirion
