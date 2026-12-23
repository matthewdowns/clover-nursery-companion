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
  // For files that mount but can't be what was last saved: nothing uses them from here on.
  void distrust();
  // Erases everything, before a restart: only while damaged, when nothing else uses flash.
  bool format();
  // Writes the root folder afresh in both of its blocks. littlefs falls back to the older one if the
  // newer is damaged, and that must hold the same folders. Needs lock() and the gate.
  bool settle();
  // Makes the log's and the room's folders, and settles the root. Needs lock() and the gate.
  bool makeFolders();
  // Walks every file, as littlefs does to find free space: if it can't, no save works. Files in the
  // `spare` folder that can't be read are removed if that helps. Needs lock() and the gate.
  bool mend(const char* spare);
  State state() const { return state_; }
  bool ready() const { return state() == State::Ready || state() == State::Formatted; }
  lfs_t* fs() { return &fs_; }
  std::mutex& lock() { return lock_; }
  uint32_t totalBytes() const { return config_.block_count * config_.block_size; }
  uint32_t usedBytes();  // Walks every file, so not for each request

  // Starting over, a piece at a time, on the store task while nothing else uses flash. Both need lock()
  // and take the gate themselves, once for each block, so the main loop goes on between them.
  static constexpr uint32_t restMs = 50;  // After each block erased, for the main loop
  enum class Wiped : uint8_t { Some, Block, All, Failed };
  // Erases the next block that isn't blank already, of the files' partition and then of the one a crash
  // leaves its memory in. Some: it only looked. Only after distrust(), which starts it from the first.
  Wiped wipeSome();
  // A new file system with its folders, on a wiped partition. False leaves it as after distrust().
  bool renew();

  // While one of these lives, littlefs's own writes take the gate one by one and erases rest after it, so
  // a piece of work on the store task lets the main loop go on. Needs lock(), and never the gate.
  class Paced {
   public:
    explicit Paced(Flash& flash) : flash_(flash) { flash_.paced_ = true; }
    ~Paced() { flash_.paced_ = false; }
    Paced(const Paced&) = delete;

   private:
    Flash& flash_;
  };

  // Erases what files that were removed or rewritten leave behind: littlefs only forgets it. First the
  // folder's own blocks are written afresh, as they hold the smallest files whole, then every block that
  // no file uses is erased, one at a time. Files may be saved in between. Failed: a block won't erase, or
  // littlefs can't be read; begin again another day. Needs lock(), and takes the gate itself.
  void startSweep();
  Wiped sweepSome(const char* folder);

 private:
  enum class Sweep : uint8_t { Folder, Count, Blocks };
  Wiped refresh(const char* folder);
  static int use(void* self, lfs_block_t block);
  bool touched(lfs_block_t block) const { return touched_[block / 8] >> (block % 8) & 1; }
  static bool blank(const esp_partition_t* partition, uint32_t from, uint32_t to);
  bool removeUnreadable(const char* folder);
  static int read(const lfs_config* c, lfs_block_t block, lfs_off_t off, void* data, lfs_size_t size);
  static int program(const lfs_config* c, lfs_block_t block, lfs_off_t off, const void* data, lfs_size_t size);
  static int erase(const lfs_config* c, lfs_block_t block);
  static int sync(const lfs_config* c);

  static constexpr uint32_t blockBytes = 4096;
  static constexpr uint32_t cacheBytes = 512;
  static constexpr uint8_t looksAtOnce = 16;  // Blocks read in one piece of wiping
  const esp_partition_t* partition_ = nullptr;
  const esp_partition_t* crash_ = nullptr;
  lfs_t fs_;
  lfs_config config_;
  std::mutex lock_;
  uint8_t rootErased_ = 0;  // Bit 0 and 1: that block of the root folder's, since settle() began
  uint32_t wipeAt_ = 0;     // The next block to look at
  Sweep sweep_ = Sweep::Folder;
  uint32_t sweepAt_ = 0;
  uint32_t sweepTries_ = 0;
  bool sweepMissed_ = false;  // A block that wouldn't erase
  uint8_t touched_[128] = {};  // A bit for each block that a sweep found in use, or that was erased since it began
  bool paced_ = false;      // littlefs's writes take the gate one by one, and erases rest after it.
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
  bool isOpen() const { return open_; }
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
