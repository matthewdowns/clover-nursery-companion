// The littlefs on the `littlefs` partition, driven straight over the partition so that every failed
// save is seen. It formats only a partition that never held anything.
#pragma once
#include <esp_partition.h>
#include <stdint.h>
#include <atomic>
#include <mutex>
#include "../core/FlashGate.h"
extern "C" {
#include "../third_party/littlefs/lfs.h"
}

namespace clover {

class Flash {
 public:
  enum class State : uint8_t { NoPartition, Ready, Formatted, Damaged };

  Flash();
  State begin();
  // Starts again from what flash holds, after a failed write: littlefs's own copy may no longer
  // match. Needs lock() and the gate. False if it won't mount.
  bool remount();
  // Erases what can't be read, before a restart: only while damaged, when nothing else uses flash.
  bool format();
  State state() const { return state_; }
  bool ready() const { return state() == State::Ready || state() == State::Formatted; }
  lfs_t* fs() { return &fs_; }
  std::mutex& lock() { return lock_; }
  uint32_t totalBytes() const { return config_.block_count * config_.block_size; }
  uint32_t usedBytes();  // Walks every file, so not for each request

 private:
  bool blank();
  static int read(const lfs_config* c, lfs_block_t block, lfs_off_t off, void* data, lfs_size_t size);
  static int program(const lfs_config* c, lfs_block_t block, lfs_off_t off, const void* data, lfs_size_t size);
  static int erase(const lfs_config* c, lfs_block_t block);
  static int sync(const lfs_config* c);

  static constexpr uint32_t blockBytes = 4096;
  static constexpr uint32_t cacheBytes = 512;
  const esp_partition_t* partition_ = nullptr;
  lfs_t fs_;
  lfs_config config_;
  std::mutex lock_;
  std::atomic<State> state_ {State::NoPartition};
  alignas(4) uint8_t readCache_[cacheBytes];
  alignas(4) uint8_t programCache_[cacheBytes];
  alignas(4) uint8_t lookahead_[128];
};

// One open file, with its cache inside it, so opening a file allocates nothing.
class FlashFile {
 public:
  explicit FlashFile(Flash& flash) : fs_(flash.fs()) {}
  ~FlashFile() { close(); }
  bool open(const char* path, int flags);
  bool append(const void* data, size_t size);
  bool trim(uint32_t want);  // Cuts the file to this size. False if it was already shorter.
  bool sync();
  bool close();
  long read(void* data, size_t size);
  bool seek(uint32_t at);
  uint32_t size();
  int error() const { return error_; }  // The first littlefs error since opening, or 0

 private:
  lfs_t* fs_;
  lfs_file_t file_;
  lfs_file_config config_ = {};
  bool open_ = false;
  bool note(int result);
  int error_ = 0;
  alignas(4) uint8_t cache_[512];
};

}  // namespace clover
