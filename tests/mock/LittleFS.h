#pragma once
// Just enough of the ESP8266 LittleFS API, in memory, to test record storage on a computer.
#include <cstddef>
#include <cstdint>
#include <cstring>
#include <map>
#include <memory>
#include <string>

inline void yield() {}

struct MockFiles {
  std::map<std::string, std::shared_ptr<std::string>> files;
  int failRename = 0;  // Fail the next N renames, like a power cut before the switch.
};
inline MockFiles& mockFiles() { static MockFiles fs; return fs; }

class File {
 public:
  File() = default;
  File(std::shared_ptr<std::string> data, bool writing) : data_(std::move(data)), writing_(writing) {}
  explicit operator bool() const { return static_cast<bool>(data_); }
  size_t size() const { return data_ ? data_->size() : 0; }
  bool seek(size_t at) { if (!data_ || at > data_->size()) return false; at_ = at; return true; }
  size_t read(uint8_t* out, size_t n) {
    if (!data_) return 0;
    n = std::min(n, data_->size() - at_);
    memcpy(out, data_->data() + at_, n);
    at_ += n;
    return n;
  }
  size_t write(const uint8_t* in, size_t n) {
    if (!data_ || !writing_) return 0;
    data_->append(reinterpret_cast<const char*>(in), n);
    return n;
  }
  void close() { data_.reset(); }
 private:
  std::shared_ptr<std::string> data_;
  bool writing_ = false;
  size_t at_ = 0;
};

struct MockLittleFS {
  bool exists(const char* path) { return mockFiles().files.count(path); }
  File open(const char* path, const char* mode) {
    auto& files = mockFiles().files;
    if (mode[0] == 'w') files[path] = std::make_shared<std::string>();
    else if (!files.count(path)) return File{};
    return File(files[path], mode[0] == 'w');
  }
  bool remove(const char* path) { return mockFiles().files.erase(path) == 1; }
  bool rename(const char* from, const char* to) {
    auto& fs = mockFiles();
    if (fs.failRename > 0) { --fs.failRename; return false; }
    if (!fs.files.count(from)) return false;
    fs.files[to] = fs.files[from];
    fs.files.erase(from);
    return true;
  }
};
inline MockLittleFS LittleFS;
