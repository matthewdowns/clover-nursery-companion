#include "Packed.h"
#include <esp_heap_caps.h>
#include <string.h>
#include "Record.h"

namespace clover {
namespace packed {

namespace {

constexpr uint8_t magic[4] = {'C', 'L', 'V', 'Z'};

void put(uint8_t* at, uint32_t value) {
  for (int i = 0; i < 4; ++i) at[i] = uint8_t(value >> (8 * i));
}

uint32_t get(const uint8_t* at) {
  return uint32_t(at[0]) | uint32_t(at[1]) << 8 | uint32_t(at[2]) << 16 | uint32_t(at[3]) << 24;
}

}  // namespace

Header look(const uint8_t* file, uint32_t fileSize, uint32_t& size) {
  if (fileSize < headerBytes || memcmp(file, magic, sizeof magic) != 0 || get(file + 12) != crc32(file, 12)) {
    return Header::Damaged;
  }
  if (get(file + 4) > formatVersion) return Header::Newer;
  size = get(file + 8);
  return Header::Sound;
}

bool Packer::begin(uint32_t mostBytes) {
  end();
  file = static_cast<uint8_t*>(heap_caps_malloc(mostBytes, MALLOC_CAP_SPIRAM));
  state_ = static_cast<tdefl_compressor*>(heap_caps_malloc(sizeof(tdefl_compressor), MALLOC_CAP_SPIRAM));
  most_ = mostBytes;
  size = headerBytes;
  if (file && state_ && tdefl_init(state_, nullptr, nullptr, TDEFL_DEFAULT_MAX_PROBES) == TDEFL_STATUS_OKAY) return true;
  end();
  return false;
}

Went Packer::some(const uint8_t* data, uint32_t dataSize) {
  size_t in = dataSize - from_ < sliceBytes ? dataSize - from_ : sliceBytes;
  size_t out = most_ - size;
  const tdefl_status is =
      tdefl_compress(state_, data + from_, &in, file + size, &out, from_ + in == dataSize ? TDEFL_FINISH : TDEFL_NO_FLUSH);
  from_ += uint32_t(in);
  size += uint32_t(out);
  if (is == TDEFL_STATUS_OKAY && (in || out)) return Went::On;
  heap_caps_free(state_);
  state_ = nullptr;
  if (is != TDEFL_STATUS_DONE) return Went::Failed;  // Or there's no more room.
  memcpy(file, magic, sizeof magic);
  put(file + 4, formatVersion);
  put(file + 8, dataSize);
  put(file + 12, crc32(file, 12));
  return Went::Done;
}

void Packer::end() {
  heap_caps_free(state_);
  heap_caps_free(file);
  *this = Packer();
}

bool Unpacker::begin() {
  end();
  state_ = static_cast<tinfl_decompressor*>(heap_caps_malloc(sizeof(tinfl_decompressor), MALLOC_CAP_SPIRAM));
  if (!state_) return false;
  tinfl_init(state_);
  return true;
}

Went Unpacker::some(const uint8_t* file, uint32_t fileSize, uint8_t* out, uint32_t room) {
  if (fileSize < from_) return Went::Failed;
  size_t in = fileSize - from_, made = room - done < pieceBytes ? room - done : pieceBytes;
  const tinfl_status is = tinfl_decompress(state_, file + from_, &in, out, out + done, &made, TINFL_FLAG_USING_NON_WRAPPING_OUTPUT_BUF);
  from_ += uint32_t(in);
  done += uint32_t(made);
  if (is == TINFL_STATUS_DONE) return Went::Done;
  return is == TINFL_STATUS_HAS_MORE_OUTPUT && done < room ? Went::On : Went::Failed;
}

void Unpacker::end() {
  heap_caps_free(state_);
  *this = Unpacker();
}

}  // namespace packed
}  // namespace clover
