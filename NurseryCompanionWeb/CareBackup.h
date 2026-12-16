#pragma once

#include <stddef.h>
#include <stdint.h>
#include <string.h>

// A backup is a header (signature, record count, body bytes), the body and a checksum of the body.
// The body is each record followed by its note.
struct CareBackup {
  static constexpr char signature[] = "NURSERY4";
  static constexpr size_t signatureSize = 8;
  static constexpr size_t headerSize = signatureSize + 8;
  static constexpr size_t footerSize = 4;
  static constexpr uint32_t initialHash = 2166136261U;

  static void putWord(uint8_t* out, uint32_t value) {
    for (unsigned i = 0; i < 4; ++i) out[i] = static_cast<uint8_t>(value >> (i * 8));
  }

  static uint32_t word(const uint8_t* bytes) {
    uint32_t result = 0;
    for (unsigned i = 0; i < 4; ++i) result |= static_cast<uint32_t>(bytes[i]) << (i * 8);
    return result;
  }

  static uint32_t hash(uint32_t previous, const uint8_t* bytes, size_t length) {
    for (size_t i = 0; i < length; ++i) previous = (previous ^ bytes[i]) * 16777619U;
    return previous;
  }

  // Each record takes recordSize bytes and up to noteLimit more for its note.
  template <typename Write>
  bool consume(const uint8_t* data, size_t length, size_t recordSize, size_t noteLimit, size_t capacity, Write write) {
    if (headerUsed_ < headerSize) {
      const size_t count = take(header_ + headerUsed_, headerSize - headerUsed_, data, length);
      headerUsed_ += count;
      if (headerUsed_ < headerSize) return true;
      records = word(header_ + signatureSize);
      remaining_ = word(header_ + signatureSize + 4);
      if (memcmp(header_, signature, signatureSize) != 0 || records > capacity ||
          remaining_ < records * recordSize || remaining_ > records * (recordSize + noteLimit)) return false;
    }
    if (remaining_) {
      const size_t count = length < remaining_ ? length : remaining_;
      if (count && !write(data, count)) return false;
      checksum_ = hash(checksum_, data, count);
      data += count;
      length -= count;
      remaining_ -= count;
    }
    if (length > footerSize - footerUsed_) return false;
    footerUsed_ += take(footer_ + footerUsed_, footerSize - footerUsed_, data, length);
    return true;
  }

  bool complete() const {
    return headerUsed_ == headerSize && footerUsed_ == footerSize && !remaining_ && word(footer_) == checksum_;
  }

  size_t records = 0;

 private:
  static size_t take(uint8_t* out, size_t space, const uint8_t*& data, size_t& length) {
    const size_t count = length < space ? length : space;
    if (count) memcpy(out, data, count);
    data += count;
    length -= count;
    return count;
  }

  uint8_t header_[headerSize]{};
  uint8_t footer_[footerSize]{};
  size_t headerUsed_ = 0;
  size_t footerUsed_ = 0;
  size_t remaining_ = 0;
  uint32_t checksum_ = initialHash;
};
