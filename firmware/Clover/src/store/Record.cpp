#include "Record.h"
#include <string.h>

namespace clover {

namespace {

constexpr uint8_t marker = 0xC5;

bool readVarint(const uint8_t*& p, const uint8_t* end, uint32_t& out) {
  out = 0;
  for (int shift = 0; shift < 35 && p < end; shift += 7) {
    const uint8_t b = *p++;
    if (shift == 28 && b > 15) return false;  // Wider than 32 bits
    out |= uint32_t(b & 0x7F) << shift;
    if (!(b & 0x80)) return true;
  }
  return false;
}

struct Out {
  uint8_t* p;
  const uint8_t* end;
  bool ok = true;
  void byte(uint8_t b) {
    if (p < end) *p++ = b;
    else ok = false;
  }
  void little(uint64_t v, int bytes) {
    for (int i = 0; i < bytes; ++i) byte(uint8_t(v >> (8 * i)));
  }
  void varint(uint32_t v) {
    for (; v >= 0x80; v >>= 7) byte(uint8_t(v) | 0x80);
    byte(uint8_t(v));
  }
  void raw(const uint8_t* data, size_t size) {
    if (!ok || size_t(end - p) < size) {
      ok = false;
      return;
    }
    memcpy(p, data, size);
    p += size;
  }
};

uint64_t readLittle(const uint8_t* p, int bytes) {
  uint64_t v = 0;
  for (int i = 0; i < bytes; ++i) v |= uint64_t(p[i]) << (8 * i);
  return v;
}

}  // namespace

uint32_t crc32(const uint8_t* data, size_t size) {
  static const uint32_t nibble[16] = {0x00000000, 0x1db71064, 0x3b6e20c8, 0x26d930ac, 0x76dc4190, 0x6b6b51f4,
                                      0x4db26158, 0x5005713c, 0xedb88320, 0xf00f9344, 0xd6d6a3e8, 0xcb61b38c,
                                      0x9b64c2b0, 0x86d3d2d4, 0xa00ae278, 0xbdbdf21c};
  uint32_t crc = 0xFFFFFFFF;
  for (size_t i = 0; i < size; ++i) {
    crc = nibble[(crc ^ data[i]) & 15] ^ (crc >> 4);
    crc = nibble[(crc ^ (data[i] >> 4)) & 15] ^ (crc >> 4);
  }
  return ~crc;
}

size_t Record::sound(const uint8_t* p, size_t left) {
  if (left < recordHeader + 8 || p[0] != marker) return 0;
  const uint8_t* body = p + 1;
  uint32_t length;
  if (!readVarint(body, p + left, length) || length < recordHeader + 2 || length > recordMax) return 0;
  const size_t before = size_t(body - p) + length;
  if (before + 4 > left || uint32_t(readLittle(p + before, 4)) != crc32(p, before)) return 0;
  return before + 4;
}

size_t Record::size(const uint8_t* frame) {
  const uint8_t* body = frame + 1;
  uint32_t length;
  readVarint(body, body + 5, length);
  return size_t(body - frame) + length + 4;
}

Record::Record(const uint8_t* frame) {
  const uint8_t* p = frame + 1;
  uint32_t length;
  readVarint(p, p + 5, length);
  body_ = p;
  end_ = p + length;
  fields_ = p + recordHeader;
  uint32_t step;
  if (!readVarint(fields_, end_, phone_) || !readVarint(fields_, end_, step)) fields_ = end_;
}

uint64_t Record::id() const { return readLittle(body_ + 2, 8); }
uint32_t Record::at() const { return uint32_t(readLittle(body_ + 10, 4)); }

uint32_t Record::seqStep() const {
  const uint8_t* p = body_ + recordHeader;
  uint32_t phone, step = 0;
  if (!readVarint(p, end_, phone) || !readVarint(p, end_, step)) return 0;
  return step;
}

bool Record::next(const uint8_t*& p, Field& out) const {
  uint32_t tag;
  if (p >= end_ || !readVarint(p, end_, tag) || !readVarint(p, end_, out.value)) return false;
  if (tag < 2 || tag > 255) return false;
  out.number = uint8_t(tag >> 1);
  out.bytes = tag & 1;
  out.data = nullptr;
  if (out.bytes) {
    if (out.value > size_t(end_ - p)) return false;
    out.data = p;
    p += out.value;
  }
  return true;
}

bool Record::find(uint8_t number, Field& out) const {
  const uint8_t* p = fields_;
  while (next(p, out)) {
    if (out.number == number) return true;
  }
  return false;
}

bool Record::readable() const {
  const uint8_t* p = fields_;
  uint32_t seen[4] = {};
  uint32_t count = 0;
  Field field;
  while (p < end_) {
    if (!next(p, field) || ++count > maxFields) return false;
    uint32_t& bits = seen[field.number / 32];
    const uint32_t bit = 1u << (field.number % 32);
    if (bits & bit) return false;
    bits |= bit;
  }
  return true;
}

uint32_t Record::value(uint8_t number, uint32_t otherwise) const {
  Field field;
  return find(number, field) ? field.value : otherwise;
}

void Draft::clear() {
  kind = flags = by = 0;
  phone = 0;
  id = 0;
  at = 0;
  zone = 0;
  count_ = 0;
  used_ = 0;
}

bool Draft::copy(const Record& from) {
  clear();
  if (!from.readable()) return false;
  kind = from.kind();
  flags = from.flags();
  id = from.id();
  at = from.at();
  zone = from.zone();
  by = from.by();
  phone = from.phone();
  bool all = true;
  from.each([&](const Field& f) { all &= f.bytes ? set(f.number, f.data, f.value) : set(f.number, f.value); });
  return all;
}

Field* Draft::slot(uint8_t number) {
  for (uint8_t i = 0; i < count_; ++i) {
    if (fields_[i].number == number) return &fields_[i];
  }
  if (count_ == maxFields) return nullptr;
  fields_[count_] = Field();
  fields_[count_].number = number;
  return &fields_[count_++];
}

bool Draft::set(uint8_t number, uint32_t value) {
  Field* f = slot(number);
  if (!f) return false;
  f->bytes = false;
  f->value = value;
  f->data = nullptr;
  return true;
}

// Moves the texts still in use down over those that were replaced.
void Draft::compact() {
  size_t to = 0;
  const uint8_t* from = text_;
  while (true) {
    Field* lowest = nullptr;
    for (uint8_t i = 0; i < count_; ++i) {
      Field& f = fields_[i];
      if (f.bytes && f.value && f.data >= from && (!lowest || f.data < lowest->data)) lowest = &f;
    }
    if (!lowest) break;
    from = lowest->data + lowest->value;
    memmove(text_ + to, lowest->data, lowest->value);
    lowest->data = text_ + to;
    to += lowest->value;
  }
  used_ = to;
}

bool Draft::set(uint8_t number, const void* data, size_t size) {
  if (used_ + size > sizeof text_) {
    drop(number);
    compact();
    if (used_ + size > sizeof text_) return false;
  }
  Field* f = slot(number);
  if (!f) return false;
  memcpy(text_ + used_, data, size);
  f->bytes = true;
  f->value = uint32_t(size);
  f->data = text_ + used_;
  used_ += size;
  return true;
}

void Draft::drop(uint8_t number) {
  for (uint8_t i = 0; i < count_; ++i) {
    if (fields_[i].number == number) {
      fields_[i] = fields_[--count_];
      return;
    }
  }
}

const Field* Draft::find(uint8_t number) const {
  for (uint8_t i = 0; i < count_; ++i) {
    if (fields_[i].number == number) return &fields_[i];
  }
  return nullptr;
}

size_t Draft::encode(uint32_t seqStep, uint8_t* out, size_t room) const {
  // The body first, four bytes in, so the marker and the length can go in front of it.
  constexpr size_t ahead = 4;
  if (room < ahead + recordHeader + 8) return 0;
  Out body {out + ahead, out + room - 4};
  body.byte(kind);
  body.byte(flags);
  body.little(id, 8);
  body.little(at, 4);
  body.byte(uint8_t(zone));
  body.byte(by);
  body.varint(phone);
  body.varint(seqStep);
  for (uint8_t number = 1; number < 128; ++number) {  // In order, so equal entries are equal bytes
    const Field* f = find(number);
    if (!f) continue;
    body.varint(uint32_t(number) << 1 | (f->bytes ? 1 : 0));
    body.varint(f->value);
    if (f->bytes) body.raw(f->data, f->value);
  }
  const size_t length = size_t(body.p - (out + ahead));
  if (!body.ok || length > recordMax) return 0;
  uint8_t head[ahead];
  Out front {head, head + sizeof head};
  front.byte(marker);
  front.varint(uint32_t(length));
  const size_t headSize = size_t(front.p - head);
  memmove(out + headSize, out + ahead, length);
  memcpy(out, head, headSize);
  Out tail {out + headSize + length, out + room};
  tail.little(crc32(out, headSize + length), 4);
  return headSize + length + 4;
}

bool sameField(const Field* a, const Field* b) {
  if (!a || !b) return a == b;
  if (a->bytes != b->bytes || a->value != b->value) return false;
  return !a->bytes || memcmp(a->data, b->data, a->value) == 0;
}

}  // namespace clover
