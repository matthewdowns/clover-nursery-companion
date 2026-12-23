// JSON, read in place and written into a growing buffer. Neither side allocates per value.
#pragma once
#include <stddef.h>
#include <stdint.h>

namespace clover {

// A value inside JSON text that has already been checked whole. Copying one copies two pointers.
class Json {
 public:
  static constexpr int maxDepth = 8;

  Json() = default;
  // Checks all of the text: exactly one value, sound UTF-8, no deeper than maxDepth.
  // An unsound text gives an absent value.
  static Json parse(const char* text, size_t size);

  bool present() const { return at_ != nullptr; }
  bool isObject() const { return at_ && *at_ == '{'; }
  bool isArray() const { return at_ && *at_ == '['; }
  bool isString() const { return at_ && *at_ == '"'; }
  bool isNull() const { return at_ && *at_ == 'n'; }
  bool isTrue() const { return at_ && *at_ == 't'; }
  bool isFalse() const { return at_ && *at_ == 'f'; }

  Json operator[](const char* key) const;  // Absent if this isn't an object, or has no such key.
  Json first() const;                      // An array's first element, or an object's first value.
  Json next() const;                       // The element after this one.
  bool key(char* out, size_t size) const;  // This member's name, when it came from an object.

  // Fixed point: decimals 1 turns 85.5 into 855. False for a value that isn't that exact number.
  bool number(int64_t& out, int decimals = 0) const;
  // Unescaped UTF-8 with a final zero. False if it isn't a string or doesn't fit.
  bool text(char* out, size_t size, size_t* length = nullptr) const;
  // The bytes of a base64 string: the standard alphabet, padded with `=`, and nothing else.
  bool base64(uint8_t* out, size_t size, size_t& length) const;
  bool is(const char* word) const;

 private:
  Json(const char* at, const char* end, const char* key) : at_(at), end_(end), key_(key) {}
  const char* at_ = nullptr;
  const char* end_ = nullptr;  // The end of the whole text
  const char* key_ = nullptr;
};

// No stray bytes, no longer forms than needed, no halves of a pair, nothing above U+10FFFF.
bool soundUtf8(const char* text, size_t size);

// Bytes in PSRAM that grow as needed. After a failed growth ok() stays false until clear().
class Buffer {
 public:
  Buffer() = default;
  ~Buffer();
  Buffer(const Buffer&) = delete;
  Buffer& operator=(const Buffer&) = delete;
  void clear(size_t keep = 0);  // Leaves `keep` bytes at the front for the caller to fill
  bool append(const void* data, size_t size);
  bool append(const char* text);
  bool ok() const { return ok_; }
  char* data() { return data_; }
  size_t size() const { return size_; }

 private:
  static constexpr size_t usualRoom = 256 * 1024;  // More than this is given back.
  bool grow(size_t want);
  char* data_ = nullptr;
  size_t size_ = 0;
  size_t room_ = 0;
  bool ok_ = true;
};

class JsonOut {
 public:
  explicit JsonOut(Buffer& out) : out_(out) {}
  JsonOut& key(const char* name);
  void open(char bracket);
  void close(char bracket);
  void number(int64_t value, int decimals = 0);
  void text(const char* value, size_t size);
  void text(const char* value);
  void base64(const uint8_t* data, size_t size);  // As a string
  void flag(bool value) { raw(value ? "true" : "false"); }
  void null() { raw("null"); }
  void raw(const char* json);  // Not `word`: Arduino.h has a macro of that name.
  size_t size() const { return out_.size(); }
  void append(const char* text, size_t size) { out_.append(text, size); }  // Part of a plain reply

  uint32_t retryAfter = 0;  // Seconds, beside an error that passes by itself
  bool plain = false;       // The reply is a sentence, and no JSON

 private:
  void comma();
  Buffer& out_;
  bool first_ = true;
};

}  // namespace clover
