#include "Json.h"
#include <initializer_list>
#include <esp_heap_caps.h>
#include <stdio.h>
#include <string.h>
#include <initializer_list>

namespace clover {

namespace {

const char* space(const char* p, const char* end) {
  while (p < end && (*p == ' ' || *p == '\n' || *p == '\r' || *p == '\t')) ++p;
  return p;
}

int hexDigit(char c) {
  if (c >= '0' && c <= '9') return c - '0';
  if (c >= 'a' && c <= 'f') return c - 'a' + 10;
  if (c >= 'A' && c <= 'F') return c - 'A' + 10;
  return -1;
}

// Each skip returns the byte after the value, or nullptr if the text isn't sound there.
const char* skipString(const char* p, const char* end) {
  if (p >= end || *p != '"') return nullptr;
  for (++p; p < end; ++p) {
    const uint8_t c = uint8_t(*p);
    if (c == '"') return p + 1;
    if (c < 0x20) return nullptr;
    if (c != '\\') continue;
    if (++p >= end) return nullptr;
    if (*p == 'u') {
      if (end - p < 5) return nullptr;
      for (int i = 1; i <= 4; ++i) {
        if (hexDigit(p[i]) < 0) return nullptr;
      }
      p += 4;
    } else if (!*p || !strchr("\"\\/bfnrt", *p)) {
      return nullptr;
    }
  }
  return nullptr;
}

const char* skipNumber(const char* p, const char* end) {
  if (p < end && *p == '-') ++p;
  const char* digits = p;
  while (p < end && *p >= '0' && *p <= '9') ++p;
  if (p == digits || (*digits == '0' && p - digits > 1)) return nullptr;
  if (p < end && *p == '.') {
    const char* fraction = ++p;
    while (p < end && *p >= '0' && *p <= '9') ++p;
    if (p == fraction) return nullptr;
  }
  if (p < end && (*p == 'e' || *p == 'E')) {
    ++p;
    if (p < end && (*p == '+' || *p == '-')) ++p;
    const char* power = p;
    while (p < end && *p >= '0' && *p <= '9') ++p;
    if (p == power) return nullptr;
  }
  return p;
}

const char* skipValue(const char* p, const char* end, int depth) {
  p = space(p, end);
  if (p >= end) return nullptr;
  if (*p == '"') return skipString(p, end);
  if (*p == '{' || *p == '[') {
    if (depth >= Json::maxDepth) return nullptr;
    const bool object = *p == '{';
    const char close = object ? '}' : ']';
    p = space(p + 1, end);
    if (p < end && *p == close) return p + 1;
    while (true) {
      if (object) {
        p = skipString(space(p, end), end);
        if (!p) return nullptr;
        p = space(p, end);
        if (p >= end || *p++ != ':') return nullptr;
      }
      p = skipValue(p, end, depth + 1);
      if (!p) return nullptr;
      p = space(p, end);
      if (p >= end) return nullptr;
      if (*p == close) return p + 1;
      if (*p++ != ',') return nullptr;
    }
  }
  for (const char* word : {"true", "false", "null"}) {
    const size_t n = strlen(word);
    if (size_t(end - p) >= n && memcmp(p, word, n) == 0) return p + n;
  }
  return skipNumber(p, end);
}

}  // namespace

bool soundUtf8(const char* text, size_t size) {
  const uint8_t* p = reinterpret_cast<const uint8_t*>(text);
  const uint8_t* end = p + size;
  while (p < end) {
    const uint8_t c = *p++;
    if (c < 0x80) continue;
    if (c < 0xC2 || c > 0xF4) return false;
    const int more = c < 0xE0 ? 1 : c < 0xF0 ? 2 : 3;
    if (end - p < more) return false;
    if ((c == 0xE0 && *p < 0xA0) || (c == 0xED && *p > 0x9F) || (c == 0xF0 && *p < 0x90) || (c == 0xF4 && *p > 0x8F)) {
      return false;
    }
    for (int i = 0; i < more; ++i) {
      if ((*p++ & 0xC0) != 0x80) return false;
    }
  }
  return true;
}

Json Json::parse(const char* text, size_t size) {
  if (!soundUtf8(text, size)) return Json();
  const char* end = text + size;
  const char* at = space(text, end);
  const char* after = skipValue(at, end, 0);
  if (!after || space(after, end) != end) return Json();
  return Json(at, end, nullptr);
}

Json Json::first() const {
  if (!isObject() && !isArray()) return Json();
  const char* p = space(at_ + 1, end_);
  if (*p == '}' || *p == ']') return Json();
  if (isArray()) return Json(p, end_, nullptr);
  const char* name = p;
  p = space(skipString(p, end_), end_);
  return Json(space(p + 1, end_), end_, name);
}

Json Json::next() const {
  if (!at_) return Json();
  const char* p = skipValue(at_, end_, 0);
  p = p ? space(p, end_) : end_;
  if (p >= end_ || *p != ',') return Json();
  p = space(p + 1, end_);
  if (!key_) return Json(p, end_, nullptr);
  const char* name = p;
  p = space(skipString(p, end_), end_);
  return Json(space(p + 1, end_), end_, name);
}

Json Json::operator[](const char* key) const {
  if (!isObject()) return Json();
  for (Json member = first(); member.present(); member = member.next()) {
    if (Json(member.key_, end_, nullptr).is(key)) return member;
  }
  return Json();
}

bool Json::key(char* out, size_t size) const { return key_ && Json(key_, end_, nullptr).text(out, size); }

bool Json::number(int64_t& out, int decimals) const {
  if (!at_) return false;
  const char* p = at_;
  const bool negative = *p == '-';
  if (negative) ++p;
  if (*p < '0' || *p > '9') return false;
  int64_t value = 0;
  for (; p < end_ && *p >= '0' && *p <= '9'; ++p) {
    if (value > INT64_MAX / 1000) return false;
    value = value * 10 + (*p - '0');
  }
  int left = decimals;
  if (p < end_ && *p == '.') {
    for (++p; p < end_ && *p >= '0' && *p <= '9'; ++p) {
      if (left > 0) {
        value = value * 10 + (*p - '0');
        --left;
      } else if (*p != '0') {
        return false;  // More precision than the field keeps
      }
    }
  }
  if (p < end_ && (*p == 'e' || *p == 'E')) return false;
  while (left-- > 0) value *= 10;
  out = negative ? -value : value;
  return true;
}

bool Json::text(char* out, size_t size, size_t* length) const {
  if (!isString() || size == 0) return false;
  size_t n = 0;
  auto put = [&](uint32_t code) {
    char bytes[4];
    size_t count = 0;
    if (code < 0x80) {
      bytes[count++] = char(code);
    } else if (code < 0x800) {
      bytes[count++] = char(0xC0 | code >> 6);
      bytes[count++] = char(0x80 | (code & 0x3F));
    } else if (code < 0x10000) {
      bytes[count++] = char(0xE0 | code >> 12);
      bytes[count++] = char(0x80 | (code >> 6 & 0x3F));
      bytes[count++] = char(0x80 | (code & 0x3F));
    } else {
      bytes[count++] = char(0xF0 | code >> 18);
      bytes[count++] = char(0x80 | (code >> 12 & 0x3F));
      bytes[count++] = char(0x80 | (code >> 6 & 0x3F));
      bytes[count++] = char(0x80 | (code & 0x3F));
    }
    if (n + count >= size) return false;
    memcpy(out + n, bytes, count);
    n += count;
    return true;
  };
  auto four = [](const char* p) {
    return uint32_t(hexDigit(p[0]) << 12 | hexDigit(p[1]) << 8 | hexDigit(p[2]) << 4 | hexDigit(p[3]));
  };
  for (const char* p = at_ + 1; *p != '"'; ++p) {
    if (*p != '\\') {
      if (n + 1 >= size) return false;
      out[n++] = *p;
      continue;
    }
    ++p;
    uint32_t code = 0;
    switch (*p) {
      case 'b': code = 8; break;
      case 'f': code = 12; break;
      case 'n': code = 10; break;
      case 'r': code = 13; break;
      case 't': code = 9; break;
      case 'u':
        code = four(p + 1);
        p += 4;
        if (code >= 0xD800 && code < 0xDC00 && p[1] == '\\' && p[2] == 'u') {
          const uint32_t low = four(p + 3);
          if (low >= 0xDC00 && low < 0xE000) {
            code = 0x10000 + ((code - 0xD800) << 10) + (low - 0xDC00);
            p += 6;
          }
        }
        if (code == 0 || (code >= 0xD800 && code < 0xE000)) code = 0xFFFD;
        break;
      default: code = uint8_t(*p);
    }
    if (!put(code)) return false;
  }
  out[n] = '\0';
  if (length) *length = n;
  return true;
}

bool Json::base64(uint8_t* out, size_t size, size_t& length) const {
  length = 0;
  if (!isString()) return false;
  auto digit = [](char c) {
    if (c >= 'A' && c <= 'Z') return c - 'A';
    if (c >= 'a' && c <= 'z') return c - 'a' + 26;
    if (c >= '0' && c <= '9') return c - '0' + 52;
    return c == '+' ? 62 : c == '/' ? 63 : -1;
  };
  for (const char* p = at_ + 1; *p != '"'; p += 4) {
    uint32_t bits = 0;
    int digits = 0;
    while (digits < 4 && digit(p[digits]) >= 0) bits = bits << 6 | uint32_t(digit(p[digits++]));
    if (digits < 2) return false;
    for (int i = digits; i < 4; ++i) {
      if (p[i] != '=') return false;
      bits <<= 6;
    }
    if (digits < 4 && p[4] != '"') return false;
    const size_t count = size_t(digits - 1);
    if (bits & (0xFFFFFFu >> (8 * count))) return false;  // Bits that belong to no byte
    if (count > size - length) return false;
    for (size_t i = 0; i < count; ++i) out[length++] = uint8_t(bits >> (16 - 8 * i));
  }
  return true;
}

bool Json::is(const char* word) const {
  char out[32];
  return text(out, sizeof out) && strcmp(out, word) == 0;
}

Buffer::~Buffer() { heap_caps_free(data_); }

void Buffer::clear(size_t keep) {
  if (room_ > usualRoom) {
    heap_caps_free(data_);
    data_ = nullptr;
    room_ = 0;
  }
  ok_ = true;
  size_ = keep <= room_ || grow(keep) ? keep : 0;
}

bool Buffer::grow(size_t want) {
  size_t room = room_ ? room_ : 4096;
  while (room < want) room *= 2;
  void* bigger = heap_caps_realloc(data_, room, MALLOC_CAP_SPIRAM);
  if (!bigger) return ok_ = false;
  data_ = static_cast<char*>(bigger);
  room_ = room;
  return true;
}

bool Buffer::append(const void* data, size_t size) {
  if (!ok_) return false;
  if (size_ + size > room_ && !grow(size_ + size)) return false;
  memcpy(data_ + size_, data, size);
  size_ += size;
  return true;
}

bool Buffer::append(const char* text) { return append(text, strlen(text)); }

void JsonOut::comma() {
  if (!first_) out_.append(",", 1);
  first_ = false;
}

JsonOut& JsonOut::key(const char* name) {
  comma();
  out_.append("\"", 1);
  out_.append(name);
  out_.append("\":", 2);
  first_ = true;
  return *this;
}

void JsonOut::open(char bracket) {
  comma();
  out_.append(&bracket, 1);
  first_ = true;
}

void JsonOut::close(char bracket) {
  out_.append(&bracket, 1);
  first_ = false;
}

void JsonOut::word(const char* raw) {
  comma();
  out_.append(raw);
}

void JsonOut::number(int64_t value, int decimals) {
  char digits[24];
  int n = snprintf(digits, sizeof digits, "%0*lld", decimals + 1 + (value < 0), (long long)value);
  if (decimals > 0) {
    memmove(digits + n - decimals + 1, digits + n - decimals, size_t(decimals) + 1);
    digits[n - decimals] = '.';
    ++n;
    while (digits[n - 1] == '0') digits[--n] = '\0';
    if (digits[n - 1] == '.') digits[--n] = '\0';
  }
  word(digits);
}

void JsonOut::base64(const uint8_t* data, size_t size) {
  static constexpr char digits[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  comma();
  out_.append("\"", 1);
  for (size_t i = 0; i < size; i += 3) {
    const size_t left = size - i;
    const uint32_t three =
        uint32_t(data[i]) << 16 | uint32_t(left > 1 ? data[i + 1] : 0) << 8 | uint32_t(left > 2 ? data[i + 2] : 0);
    const char four[4] = {digits[three >> 18], digits[three >> 12 & 63], left > 1 ? digits[three >> 6 & 63] : '=',
                          left > 2 ? digits[three & 63] : '='};
    out_.append(four, 4);
  }
  out_.append("\"", 1);
}

void JsonOut::text(const char* value) { text(value, strlen(value)); }

void JsonOut::text(const char* value, size_t size) {
  comma();
  out_.append("\"", 1);
  size_t from = 0;
  for (size_t i = 0; i < size; ++i) {
    const uint8_t c = uint8_t(value[i]);
    if (c >= 0x20 && c != '"' && c != '\\') continue;
    out_.append(value + from, i - from);
    from = i + 1;
    char escaped[8];
    if (c == '"' || c == '\\') {
      escaped[0] = '\\';
      escaped[1] = char(c);
      escaped[2] = '\0';
    } else if (c == '\n') {
      strcpy(escaped, "\\n");
    } else {
      snprintf(escaped, sizeof escaped, "\\u%04x", unsigned(c));
    }
    out_.append(escaped);
  }
  out_.append(value + from, size - from);
  out_.append("\"", 1);
}

}  // namespace clover
