// A file of the log, compressed: a short header, then one raw deflate stream made by the miniz in the
// chip's ROM. Both ways go a piece at a time, so the main loop gets a turn between them. The records
// inside have their own CRCs, so damage shows there.
#pragma once
#include <miniz.h>
#include <stddef.h>
#include <stdint.h>

namespace clover {
namespace packed {

constexpr uint32_t headerBytes = 16;  // "CLVZ", the format, the size unpacked, and the CRC-32 of those
constexpr uint32_t formatVersion = 1;
constexpr uint32_t sliceBytes = 1024;  // Compressed in one piece: about 3 ms
constexpr uint32_t pieceBytes = 8192;  // Unpacked in one piece: about 3 ms

enum class Went : uint8_t { On, Done, Failed };
enum class Header : uint8_t { Sound, Damaged, Newer };

// Tells what's in a file. `size` is that of the data unpacked, only if the header is sound.
Header look(const uint8_t* file, uint32_t fileSize, uint32_t& size);

// Both need end(), and may be used again after it. Their memory is in PSRAM.
struct Packer {
  uint8_t* file = nullptr;  // The packed file. Whoever takes it sets this to nullptr.
  uint32_t size = 0;        // Of it, so far
  bool begin(uint32_t mostBytes);  // Takes 168 KB until it ends, and room for the file
  Went some(const uint8_t* data, uint32_t dataSize);
  void end();

 private:
  tdefl_compressor* state_ = nullptr;
  uint32_t most_ = 0;
  uint32_t from_ = 0;
};

struct Unpacker {
  uint32_t done = 0;  // Bytes unpacked. They count even after Failed.
  bool begin();       // Takes 11 KB
  bool begun() const { return state_; }
  // Give it the same file and the same place each time.
  Went some(const uint8_t* file, uint32_t fileSize, uint8_t* out, uint32_t room);
  void end();

 private:
  tinfl_decompressor* state_ = nullptr;
  uint32_t from_ = headerBytes;
};

}  // namespace packed
}  // namespace clover
