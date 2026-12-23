// Deflate and inflate (RFC 1951) for a computer, called as the chip's ROM is. Written to be short, not
// fast. Its streams and the ROM's can be read by either.
#include <miniz.h>
#include <string.h>
#include <algorithm>
#include <vector>

namespace {

constexpr int lengthCodes = 29, distanceCodes = 30;
constexpr uint16_t lengthFrom[lengthCodes] = {3,  4,  5,  6,  7,  8,  9,  10, 11,  13,  15,  17,  19,  23, 27,
                                              31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258};
constexpr uint8_t lengthExtra[lengthCodes] = {0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0};
constexpr uint16_t distanceFrom[distanceCodes] = {1,   2,   3,   4,   5,   7,    9,    13,   17,   25,   33,   49,   65,    97,    129,
                                                  193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577};
constexpr uint8_t distanceExtra[distanceCodes] = {0, 0, 0, 0, 1, 1, 2, 2,  3,  3,  4,  4,  5,  5,  6,
                                                  6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13};
constexpr uint8_t lengthOrder[19] = {16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15};

struct Out {
  uint8_t* bytes;
  size_t size, count = 0;
  uint32_t bits = 0, held = 0;
  bool ok = true;

  void put(uint32_t value, uint32_t many) {
    for (uint32_t i = 0; i < many; ++i) {
      bits |= (value >> i & 1) << held;
      if (++held == 8) flush();
    }
  }
  void flush() {
    if (!held) return;
    ok = ok && count < size;
    if (ok) bytes[count++] = uint8_t(bits);
    bits = held = 0;
  }
};

struct Code {
  std::vector<uint8_t> length;
  std::vector<uint16_t> bits;  // The first bit to send is the lowest.

  // The lengths come from a Huffman tree. If one is too long, the counts are flattened until none is.
  Code(std::vector<uint32_t> count, uint8_t longest) : length(count.size()), bits(count.size()) {
    // At least two codes, or some readers won't take it.
    for (size_t i = 0; i < 2; ++i) count[i] = std::max(count[i], 1u);
    while (true) {
      struct Node {
        uint32_t count;
        int parent;
      };
      std::vector<Node> nodes;
      std::vector<int> of(count.size(), -1), open;
      for (size_t i = 0; i < count.size(); ++i) {
        if (!count[i]) continue;
        of[i] = int(nodes.size());
        open.push_back(of[i]);
        nodes.push_back({count[i], -1});
      }
      auto more = [&](int a, int b) { return nodes[size_t(a)].count > nodes[size_t(b)].count; };
      std::make_heap(open.begin(), open.end(), more);
      auto least = [&] {
        std::pop_heap(open.begin(), open.end(), more);
        const int node = open.back();
        open.pop_back();
        return node;
      };
      while (open.size() > 1) {
        const int a = least(), b = least(), above = int(nodes.size());
        nodes[size_t(a)].parent = nodes[size_t(b)].parent = above;
        nodes.push_back({nodes[size_t(a)].count + nodes[size_t(b)].count, -1});
        open.push_back(above);
        std::push_heap(open.begin(), open.end(), more);
      }
      uint32_t most = 0;
      for (size_t i = 0; i < count.size(); ++i) {
        uint32_t depth = 0;
        for (int node = of[i]; node >= 0 && nodes[size_t(node)].parent >= 0; node = nodes[size_t(node)].parent) ++depth;
        length[i] = uint8_t(depth);
        most = std::max(most, depth);
      }
      if (most <= longest) break;
      for (uint32_t& one : count) one = one ? one / 2 + 1 : 0;
    }
    uint32_t next = 0;
    for (uint8_t size = 1; size <= longest; ++size, next <<= 1) {
      for (size_t i = 0; i < length.size(); ++i) {
        if (length[i] != size) continue;
        uint32_t turned = 0;
        for (uint8_t b = 0; b < size; ++b) turned |= (next >> b & 1) << (size - 1 - b);
        bits[i] = uint16_t(turned);
        ++next;
      }
    }
  }
  void put(Out& out, size_t symbol) const { out.put(bits[symbol], length[symbol]); }
};

int codeOf(const uint16_t* from, int count, uint32_t value) { return int(std::upper_bound(from, from + count, value) - from) - 1; }

// One block with codes of its own
void deflate(const uint8_t* in, size_t size, Out& out) {
  struct Token {
    uint16_t length, distance;  // Or a byte and 0
  };
  std::vector<Token> tokens;
  std::vector<int> head(1 << 15, -1), before(size);
  for (size_t at = 0; at < size;) {
    size_t best = 0, away = 0;
    auto hash = [&](size_t i) { return (in[i] << 10 ^ in[i + 1] << 5 ^ in[i + 2]) & 0x7FFF; };
    if (at + 3 <= size) {
      const size_t most = std::min<size_t>(258, size - at);
      int probes = TDEFL_DEFAULT_MAX_PROBES;
      for (int from = head[size_t(hash(at))]; from >= 0 && at - size_t(from) <= 32768 && probes--; from = before[size_t(from)]) {
        size_t same = 0;
        while (same < most && in[size_t(from) + same] == in[at + same]) ++same;
        if (same > best) best = same, away = at - size_t(from);
      }
    }
    if (best < 3) best = 1, away = 0;
    tokens.push_back({uint16_t(away ? best : in[at]), uint16_t(away)});
    for (; best; --best, ++at) {
      if (at + 3 > size) continue;
      before[at] = head[size_t(hash(at))];
      head[size_t(hash(at))] = int(at);
    }
  }
  std::vector<uint32_t> lengths(286), distances(30);
  lengths[256] = 1;
  for (const Token& token : tokens) {
    ++lengths[token.distance ? size_t(257 + codeOf(lengthFrom, lengthCodes, token.length)) : token.length];
    if (token.distance) ++distances[size_t(codeOf(distanceFrom, distanceCodes, token.distance))];
  }
  const Code first(lengths, 15), second(distances, 15);
  std::vector<uint8_t> all = first.length;
  all.insert(all.end(), second.length.begin(), second.length.end());
  std::vector<uint32_t> counts(19);
  for (uint8_t one : all) ++counts[one];
  const Code sizes(counts, 7);
  out.put(1, 1);
  out.put(2, 2);
  out.put(286 - 257, 5);
  out.put(30 - 1, 5);
  out.put(19 - 4, 4);
  for (uint8_t one : lengthOrder) out.put(sizes.length[one], 3);
  for (uint8_t one : all) sizes.put(out, one);
  for (const Token& token : tokens) {
    if (!token.distance) {
      first.put(out, token.length);
      continue;
    }
    const int length = codeOf(lengthFrom, lengthCodes, token.length), away = codeOf(distanceFrom, distanceCodes, token.distance);
    first.put(out, size_t(257 + length));
    out.put(token.length - lengthFrom[length], lengthExtra[length]);
    second.put(out, size_t(away));
    out.put(token.distance - distanceFrom[away], distanceExtra[away]);
  }
  first.put(out, 256);
  out.flush();
}

// False if the lengths can't be a code.
bool build(tinfl_code& code, const uint8_t* lengths, int count) {
  memset(&code, 0, sizeof code);
  for (int i = 0; i < count; ++i) ++code.count[lengths[i]];
  code.count[0] = 0;
  int left = 1;
  uint16_t from[16] = {};
  for (int size = 1; size < 16; ++size) {
    left = left * 2 - code.count[size];
    if (left < 0) return false;
    if (size < 15) from[size + 1] = uint16_t(from[size] + code.count[size]);
  }
  for (int i = 0; i < count; ++i) {
    if (lengths[i]) code.symbol[from[lengths[i]]++] = uint16_t(i);
  }
  return true;
}

struct In {
  tinfl_decompressor& r;
  const uint8_t* next;
  const uint8_t* end;
  bool ok = true;

  uint32_t take(uint32_t many) {
    while (ok && r.bitCount < many) {
      ok = next < end;
      if (ok) r.bits |= uint32_t(*next++) << r.bitCount;
      r.bitCount += 8;
    }
    const uint32_t value = r.bits & ((1u << many) - 1);
    r.bits >>= many;
    r.bitCount -= many;
    return ok ? value : 0;
  }
  int symbol(const tinfl_code& code) {
    int value = 0, first = 0, index = 0;
    for (int size = 1; size < 16 && ok; ++size) {
      value |= int(take(1));
      const int count = code.count[size];
      if (value - count < first) return ok ? code.symbol[index + value - first] : -1;
      index += count;
      first = (first + count) << 1;
      value <<= 1;
    }
    ok = false;
    return -1;
  }
};

enum : uint32_t { Begin, Head, Stored, Symbols, Copy, Done, Bad };

bool head(In& in, tinfl_decompressor& r) {
  r.last = in.take(1);
  const uint32_t type = in.take(2);
  if (type == 0) {
    in.take(r.bitCount % 8);
    r.left = in.take(16);
    const uint32_t other = in.take(16);
    r.m_state = Stored;
    return in.ok && (r.left ^ other) == 0xFFFF;
  }
  if (type == 3) return false;
  uint8_t lengths[320] = {};
  int first = 288, second = 30;
  if (type == 1) {
    for (int i = 0; i < 288; ++i) lengths[i] = i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8;
    memset(lengths + 288, 5, 30);
  } else {
    first = 257 + int(in.take(5));
    second = 1 + int(in.take(5));
    const uint32_t many = 4 + in.take(4);
    uint8_t sizes[19] = {};
    for (uint32_t i = 0; i < many; ++i) sizes[lengthOrder[i]] = uint8_t(in.take(3));
    if (!in.ok || first > 286 || second > 30 || !build(r.lengths, sizes, 19)) return false;
    for (int i = 0; i < first + second;) {
      const int symbol = in.symbol(r.lengths);
      if (symbol < 0) return false;
      if (symbol < 16) {
        lengths[i++] = uint8_t(symbol);
        continue;
      }
      if (symbol == 16 && !i) return false;
      const uint8_t again = symbol == 16 ? lengths[i - 1] : 0;
      uint32_t times = symbol == 16 ? 3 + in.take(2) : symbol == 17 ? 3 + in.take(3) : 11 + in.take(7);
      if (i + int(times) > first + second) return false;
      while (times--) lengths[i++] = again;
    }
  }
  r.m_state = Symbols;
  return in.ok && build(r.lengths, lengths, first) && build(r.distances, lengths + first, second);
}

}  // namespace

tdefl_status tdefl_init(tdefl_compressor* d, tdefl_put_buf_func_ptr put, void*, int flags) {
  if (put || flags != TDEFL_DEFAULT_MAX_PROBES) return TDEFL_STATUS_BAD_PARAM;  // Not needed so far
  d->taken = d->made = d->given = 0;
  d->packed = false;
  return TDEFL_STATUS_OKAY;
}

tdefl_status tdefl_compress(tdefl_compressor* d, const void* in, size_t* inSize, void* out, size_t* outSize, tdefl_flush flush) {
  if (d->taken + *inSize > sizeof d->in || (d->packed && (*inSize || flush != TDEFL_FINISH))) return TDEFL_STATUS_BAD_PARAM;
  memcpy(d->in + d->taken, in, *inSize);
  d->taken += *inSize;
  if (flush == TDEFL_FINISH && !d->packed) {
    Out all {d->out, sizeof d->out};
    deflate(d->in, d->taken, all);
    if (!all.ok) return TDEFL_STATUS_BAD_PARAM;
    d->made = all.count;
    d->packed = true;
  }
  *outSize = std::min(*outSize, d->made - d->given);
  memcpy(out, d->out + d->given, *outSize);
  d->given += *outSize;
  return d->packed && d->given == d->made ? TDEFL_STATUS_DONE : TDEFL_STATUS_OKAY;
}

tinfl_status tinfl_decompress(tinfl_decompressor* r, const mz_uint8* input, size_t* inSize, mz_uint8* outStart,
                              mz_uint8* outNext, size_t* outSize, const mz_uint32 flags) {
  if (flags != TINFL_FLAG_USING_NON_WRAPPING_OUTPUT_BUF) return TINFL_STATUS_BAD_PARAM;  // Not needed so far
  In in {*r, input, input + *inSize};
  mz_uint8 *out = outNext, *const end = outNext + *outSize;
  if (r->m_state == Begin) {
    r->bits = r->bitCount = r->left = r->distance = 0;
    r->m_state = Head;
  }
  bool full = false;
  while (r->m_state != Done && r->m_state != Bad && !full) {
    if (r->m_state == Head) {
      if (!head(in, *r)) r->m_state = Bad;
    } else if (r->m_state == Symbols) {
      if ((full = out == end)) break;  // As the ROM does, before it knows whether more comes
      const int symbol = in.symbol(r->lengths);
      if (symbol < 0) {
        r->m_state = Bad;
      } else if (symbol < 256) {
        *out++ = uint8_t(symbol);
      } else if (symbol == 256) {
        r->m_state = r->last ? Done : Head;
      } else if (symbol - 257 >= lengthCodes) {
        r->m_state = Bad;
      } else {
        r->left = lengthFrom[symbol - 257] + in.take(lengthExtra[symbol - 257]);
        const int away = in.symbol(r->distances);
        r->distance = away < 0 || away >= distanceCodes ? 0 : distanceFrom[away] + in.take(distanceExtra[away]);
        r->m_state = in.ok && r->distance && r->distance <= size_t(out - outStart) ? Copy : Bad;
      }
    } else {
      for (; r->left && out < end; --r->left) {
        *out = r->m_state == Copy ? out[-long(r->distance)] : uint8_t(in.take(8));
        out += in.ok;
        if (!in.ok) break;
      }
      if (!in.ok) r->m_state = Bad;
      else if (r->left) full = true;
      else r->m_state = r->m_state == Copy ? Symbols : r->last ? Done : Head;
    }
  }
  *inSize = size_t(in.next - input);
  *outSize = size_t(out - outNext);
  return r->m_state == Bad ? TINFL_STATUS_FAILED : r->m_state == Done ? TINFL_STATUS_DONE : TINFL_STATUS_HAS_MORE_OUTPUT;
}
