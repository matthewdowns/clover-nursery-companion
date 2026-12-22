// One version of one family entry, as bytes:
//   0xC5 | varint length | body | CRC-32 of everything before it, little endian
//   body: kind u8, flags u8, id u64, at u32 UTC, zone i8 (quarter hours), by u8, varint phone,
//         varint seq - the file's first seq, then fields: varint (number << 1 | isBytes), then a
//         varint, or a varint length and that many bytes
//
// Limits that are part of the format, so older firmware can always carry what newer firmware wrote:
// field numbers 1 to 127, each at most once, at most 32 fields, and values that fit in 32 bits. People
// are 1 to 31 and children 1 to 8. Phone numbers only grow and are never used again.
#pragma once
#include <stddef.h>
#include <stdint.h>

namespace clover {

constexpr size_t recordMax = 9000;  // A 2,000-character letter in four-byte characters, and its header
constexpr size_t recordHeader = 16;  // What comes before the phone
constexpr uint8_t maxFields = 32;
constexpr uint8_t maxPeople = 31;
constexpr uint8_t maxChildren = 8;

uint32_t crc32(const uint8_t* data, size_t size);

struct Field {
  uint8_t number = 0;
  bool bytes = false;
  uint32_t value = 0;              // The number, or the length of `data`
  const uint8_t* data = nullptr;
};

enum RecordFlag : uint8_t {
  flagRunning = 1,
  flagRemoved = 2,
  flagTextDropped = 4,  // Reserved: the note and details of an entry removed long ago are gone.
};

// Field numbers every kind shares. A kind's own fields start at 16.
enum CommonField : uint8_t {
  fieldRev = 1,
  fieldLength = 2,       // Seconds, plus one
  fieldChildren = 3,     // Bit mask
  fieldLoggedOffset = 4, // Seconds after `at`, zigzag
  fieldAssumed = 5,
  fieldNote = 6,
  fieldEditedAt = 7,
  fieldEditedBy = 8,
  fieldEditedPhone = 9,
  fieldRemovedAt = 10,    // Only if the time was known. The flag says it's removed.
  fieldTimeQuality = 11,  // Of `at`'s clock when the entry was made
  fieldSource = 12,
};

// Reads a sound record where it lies.
class Record {
 public:
  Record() = default;
  explicit Record(const uint8_t* frame);
  // The size of the sound record at p, or 0.
  static size_t sound(const uint8_t* p, size_t left);
  // The size of a record already known to be sound.
  static size_t size(const uint8_t* frame);

  bool present() const { return body_ != nullptr; }
  uint8_t kind() const { return body_[0]; }
  uint8_t flags() const { return body_[1]; }
  bool running() const { return flags() & flagRunning; }
  uint64_t id() const;
  uint32_t at() const;
  int8_t zone() const { return int8_t(body_[14]); }
  uint8_t by() const { return body_[15]; }
  uint32_t phone() const { return phone_; }
  uint32_t seqStep() const;
  bool find(uint8_t number, Field& out) const;
  uint32_t value(uint8_t number, uint32_t otherwise = 0) const;
  uint32_t rev() const { return value(fieldRev, 1); }
  bool removed() const { return flags() & flagRemoved; }
  // False if any field breaks the format's limits. Such an entry can be shown and sent, but a change
  // would lose what this firmware can't read.
  bool readable() const;

  template <typename Take>
  void each(Take take) const {
    const uint8_t* p = fields_;
    Field field;
    while (next(p, field)) take(field);
  }

 private:
  bool next(const uint8_t*& p, Field& out) const;
  const uint8_t* body_ = nullptr;
  const uint8_t* fields_ = nullptr;
  const uint8_t* end_ = nullptr;
  uint32_t phone_ = 0;
};

// An entry being written or changed. Large, so each is made once, at start-up, in PSRAM.
class Draft {
 public:
  uint8_t kind = 0;
  uint8_t flags = 0;
  uint64_t id = 0;
  uint32_t at = 0;
  int8_t zone = 0;
  uint8_t by = 0;
  uint32_t phone = 0;

  void clear();
  bool copy(const Record& from);  // False if it can't carry every field
  bool set(uint8_t number, uint32_t value);
  bool set(uint8_t number, const void* data, size_t size);
  void drop(uint8_t number);
  const Field* find(uint8_t number) const;
  // Returns the size of the record written, or 0 if it doesn't fit.
  size_t encode(uint32_t seqStep, uint8_t* out, size_t room) const;

 private:
  Field* slot(uint8_t number);
  void compact();
  Field fields_[maxFields];
  uint8_t count_ = 0;
  uint8_t text_[recordMax - 200];
  size_t used_ = 0;
};

bool sameField(const Field* a, const Field* b);

}  // namespace clover
