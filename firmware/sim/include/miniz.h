// A stand-in for the miniz in the chip's ROM: the same calls with the same meaning, and the same format,
// for the parts the firmware uses. See ../Miniz.cpp.
#pragma once
#include <stddef.h>
#include <stdint.h>

typedef uint8_t mz_uint8;
typedef uint32_t mz_uint32;

enum { TDEFL_DEFAULT_MAX_PROBES = 128 };
typedef enum { TDEFL_STATUS_BAD_PARAM = -2, TDEFL_STATUS_PUT_BUF_FAILED = -1, TDEFL_STATUS_OKAY = 0, TDEFL_STATUS_DONE = 1 } tdefl_status;
typedef enum { TDEFL_NO_FLUSH = 0, TDEFL_FINISH = 4 } tdefl_flush;
typedef int (*tdefl_put_buf_func_ptr)(const void* data, int size, void* user);

struct tdefl_compressor {
  uint8_t in[70000];  // All of it, and compressed at the end
  uint8_t out[80000];
  size_t taken, made, given;
  bool packed;
};

tdefl_status tdefl_init(tdefl_compressor* d, tdefl_put_buf_func_ptr put, void* user, int flags);
tdefl_status tdefl_compress(tdefl_compressor* d, const void* in, size_t* inSize, void* out, size_t* outSize, tdefl_flush flush);

enum { TINFL_FLAG_USING_NON_WRAPPING_OUTPUT_BUF = 4 };
typedef enum {
  TINFL_STATUS_BAD_PARAM = -3,
  TINFL_STATUS_FAILED = -1,
  TINFL_STATUS_DONE = 0,
  TINFL_STATUS_NEEDS_MORE_INPUT = 1,
  TINFL_STATUS_HAS_MORE_OUTPUT = 2
} tinfl_status;

struct tinfl_code {
  uint16_t count[16], symbol[288];
};

struct tinfl_decompressor {
  uint32_t m_state;  // 0 begins.
  uint32_t bits, bitCount, left, distance;
  bool last;
  tinfl_code lengths, distances;
};

#define tinfl_init(r) do { (r)->m_state = 0; } while (0)
tinfl_status tinfl_decompress(tinfl_decompressor* r, const mz_uint8* in, size_t* inSize, mz_uint8* outStart,
                              mz_uint8* outNext, size_t* outSize, const mz_uint32 flags);
