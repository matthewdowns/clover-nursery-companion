#pragma once
// Just enough of the ESP8266 LittleFS API, in memory, to test record storage on a computer.
#include <algorithm>
#include <cstddef>
#include <cstdint>
#include <cstring>
#include <map>
#include <memory>
#include <string>
#include <vector>

inline void yield() {}

struct MockFiles {
  std::map<std::string, std::shared_ptr<std::string>> files;
  int failRename = 0;  // Fail the next N renames, like a power cut before the switch.
  int failWrites = 0;  // Fail the next N writes, like a full filesystem.
};
inline MockFiles& mockFiles() { static MockFiles fs; return fs; }

class File {
 public:
  File() = default;
  File(std::shared_ptr<std::string> data, char mode, bool update)
      : data_(std::move(data)), writing_(mode != 'r' || update), append_(mode == 'a') {}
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
  // Writes at the position, or at the end in append mode, like LittleFS.
  size_t write(const uint8_t* in, size_t n) {
    if (!data_ || !writing_) return 0;
    if (mockFiles().failWrites > 0) { --mockFiles().failWrites; return 0; }
    if (append_) at_ = data_->size();
    if (at_ + n > data_->size()) data_->resize(at_ + n);
    memcpy(&(*data_)[at_], in, n);
    at_ += n;
    return n;
  }
  void close() { data_.reset(); }
 private:
  std::shared_ptr<std::string> data_;
  bool writing_ = false, append_ = false;
  size_t at_ = 0;
};

// Lists the files in the root folder, by name without the leading slash.
class Dir {
 public:
  explicit Dir(std::vector<std::string> names) : names_(std::move(names)) {}
  bool next() { return ++at_ < names_.size(); }
  std::string fileName() const { return names_[at_]; }
 private:
  std::vector<std::string> names_;
  size_t at_ = SIZE_MAX;
};

struct MockLittleFS {
  bool exists(const char* path) { return mockFiles().files.count(path); }
  File open(const char* path, const char* mode) {
    auto& files = mockFiles().files;
    if (mode[0] == 'w' || (mode[0] == 'a' && !files.count(path))) files[path] = std::make_shared<std::string>();
    else if (!files.count(path)) return File{};
    return File(files[path], mode[0], mode[1] == '+');
  }
  Dir openDir(const char*) {
    std::vector<std::string> names;
    for (const auto& file : mockFiles().files) names.push_back(file.first.substr(1));
    return Dir(names);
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
