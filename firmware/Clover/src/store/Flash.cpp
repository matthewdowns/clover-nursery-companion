#include "Flash.h"
#include <freertos/FreeRTOS.h>
#include <freertos/task.h>
#include <stdio.h>
#include <string.h>
#include <initializer_list>

namespace clover {

Flash::Flash() {
  memset(&fs_, 0, sizeof fs_);
  memset(&config_, 0, sizeof config_);
  config_.context = this;
  config_.read = read;
  config_.prog = program;
  config_.erase = erase;
  config_.sync = sync;
  config_.read_size = 128;
  config_.prog_size = 128;
  config_.block_size = blockBytes;
  config_.cache_size = cacheBytes;
  config_.lookahead_size = sizeof lookahead_;
  // Folders stay where they are. Moving one leaves the older half of its parent pointing at the old
  // place. Even at 100 saves a day, a folder's two blocks last over 100 years.
  config_.block_cycles = -1;
  config_.name_max = 64;
  config_.read_buffer = readCache_;
  config_.prog_buffer = programCache_;
  config_.lookahead_buffer = lookahead_;
}

bool Flash::blank(const esp_partition_t* partition, uint32_t from, uint32_t to) {
  uint8_t bytes[128];
  for (uint32_t at = from; at < to; at += sizeof bytes) {
    if (esp_partition_read(partition, at, bytes, sizeof bytes) != ESP_OK) return false;
    for (uint8_t b : bytes) {
      if (b != 0xFF) return false;
    }
  }
  return true;
}

Flash::State Flash::begin() {
  partition_ = esp_partition_find_first(ESP_PARTITION_TYPE_DATA, ESP_PARTITION_SUBTYPE_DATA_LITTLEFS, "littlefs");
  if (!partition_) return state_ = State::NoPartition;
  crash_ = esp_partition_find_first(ESP_PARTITION_TYPE_DATA, ESP_PARTITION_SUBTYPE_DATA_COREDUMP, "coredump");
  config_.block_count = partition_->size / blockBytes;
  if (lfs_mount(&fs_, &config_) == 0) return state_ = State::Ready;
  // Set up only if nothing but the first two blocks was ever written: a first format that lost its power
  // can have touched only those.
  if (!blank(partition_, 2 * blockBytes, totalBytes())) return state_ = State::Damaged;
  const bool made = lfs_format(&fs_, &config_) == 0 && lfs_mount(&fs_, &config_) == 0;
  return state_ = made ? State::Formatted : State::Damaged;
}

bool Flash::remount() {
  if (state_ == State::NoPartition) return false;
  if (ready()) lfs_unmount(&fs_);
  state_ = lfs_mount(&fs_, &config_) == 0 ? State::Ready : State::Damaged;
  return ready();
}

void Flash::distrust() {
  if (ready()) lfs_unmount(&fs_);
  state_ = State::Damaged;
  wipeAt_ = 0;
}

bool Flash::format() { return state_ == State::Damaged && lfs_format(&fs_, &config_) == 0; }

bool Flash::settle() {
  // Each change is added to the newer block until it's full, and then all goes to the other one.
  rootErased_ = 0;
  for (uint8_t n = 0; rootErased_ != 3; ++n) {
    if (n == 200 || lfs_setattr(&fs_, "/", 's', &n, 1) != 0) return false;
  }
  return true;
}

// Every folder there will ever be, so the root folder never changes again.
bool Flash::makeFolders() {
  for (const char* folder : {"care", "room"}) {
    const int made = lfs_mkdir(&fs_, folder);
    if (made != 0 && made != LFS_ERR_EXIST) return false;
  }
  return settle();
}

Flash::Wiped Flash::wipeSome() {
  if (state_ != State::Damaged) return Wiped::Failed;
  const uint32_t files = config_.block_count, all = files + (crash_ ? crash_->size / blockBytes : 0);
  for (uint8_t looks = 0; looks < looksAtOnce; ++looks, ++wipeAt_) {
    if (wipeAt_ >= all) return Wiped::All;
    const esp_partition_t* partition = wipeAt_ < files ? partition_ : crash_;
    const uint32_t at = (wipeAt_ < files ? wipeAt_ : wipeAt_ - files) * blockBytes;
    if (blank(partition, at, at + blockBytes)) continue;
    {
      std::lock_guard<std::mutex> burst(flashGate());
      if (esp_partition_erase_range(partition, at, blockBytes) != ESP_OK) return Wiped::Failed;
    }
    if (!blank(partition, at, at + blockBytes)) return Wiped::Failed;
    ++wipeAt_;
    return Wiped::Block;
  }
  return Wiped::Some;
}

bool Flash::renew() {
  if (state_ != State::Damaged) return false;
  paced_ = true;
  bool made = lfs_format(&fs_, &config_) == 0 && lfs_mount(&fs_, &config_) == 0;
  if (made) {
    state_ = State::Formatted;
    made = makeFolders();
  }
  paced_ = false;
  if (!made) distrust();
  return made;
}

void Flash::startSweep() {
  sweep_ = Sweep::Folder;
  sweepAt_ = sweepTries_ = 0;
  sweepMissed_ = false;
  memset(touched_, 0, sizeof touched_);
}

int Flash::use(void* self, lfs_block_t block) {
  if (block < sizeof touched_ * 8) static_cast<Flash*>(self)->touched_[block / 8] |= uint8_t(1 << (block % 8));
  return 0;
}

Flash::Wiped Flash::sweepSome(const char* folder) {
  if (!ready() || config_.block_count > sizeof touched_ * 8) return Wiped::Failed;
  if (sweep_ == Sweep::Folder) {
    const Wiped is = refresh(folder);
    if (is != Wiped::All) return is;
    sweep_ = Sweep::Count;
    return Wiped::Some;
  }
  if (sweep_ == Sweep::Count) {
    // littlefs erases each block before it uses it, so any taken after this is marked by then too.
    memset(touched_, 0, sizeof touched_);
    if (lfs_fs_traverse(&fs_, use, this) != 0) return Wiped::Failed;
    sweep_ = Sweep::Blocks;
    return Wiped::Some;
  }
  for (uint8_t looks = 0; looks < looksAtOnce; ++looks, ++sweepAt_) {
    if (sweepAt_ >= config_.block_count) return sweepMissed_ ? Wiped::Failed : Wiped::All;
    const uint32_t at = sweepAt_ * blockBytes;
    if (touched(sweepAt_) || blank(partition_, at, at + blockBytes)) continue;
    {
      std::lock_guard<std::mutex> burst(flashGate());
      esp_partition_erase_range(partition_, at, blockBytes);
    }
    if (!blank(partition_, at, at + blockBytes)) sweepMissed_ = true;
    ++sweepAt_;
    return Wiped::Block;
  }
  return Wiped::Some;
}

// A change to a file's attribute is added to the newer of its folder's two blocks until that's full, and
// then what still counts goes to the other one. All once both have been erased.
Flash::Wiped Flash::refresh(const char* folder) {
  lfs_dir_t dir;
  lfs_info info;
  char name[48] = "";
  if (lfs_dir_open(&fs_, &dir, folder) != 0) return Wiped::Failed;
  int got = 0;
  while (!name[0] && (got = lfs_dir_read(&fs_, &dir, &info)) > 0) {
    if (info.type != LFS_TYPE_REG || (touched(dir.m.pair[0]) && touched(dir.m.pair[1]))) continue;
    snprintf(name, sizeof name, "%.8s/%.32s", folder, info.name);
  }
  lfs_dir_close(&fs_, &dir);
  if (!name[0]) return got == 0 ? Wiped::All : Wiped::Failed;
  if (++sweepTries_ > 200) return Wiped::Failed;
  const uint8_t n = uint8_t(sweepTries_);
  std::lock_guard<std::mutex> burst(flashGate());
  for (uint8_t i = 0; i < 8; ++i) {
    if (lfs_setattr(&fs_, name, 's', &n, 1) != 0) return Wiped::Failed;
  }
  return Wiped::Block;
}

bool Flash::mend(const char* spare) {
  if (lfs_fs_size(&fs_) >= 0) return true;
  while (removeUnreadable(spare)) {
  }
  return lfs_fs_size(&fs_) >= 0;
}

// Removes the first such file. False if there's none, or it can't be removed.
bool Flash::removeUnreadable(const char* folder) {
  lfs_dir_t dir;
  lfs_info info;
  char name[48] = "";
  if (lfs_dir_open(&fs_, &dir, folder) != 0) return false;
  while (!name[0] && lfs_dir_read(&fs_, &dir, &info) > 0) {
    if (info.type != LFS_TYPE_REG) continue;
    snprintf(name, sizeof name, "%.8s/%.32s", folder, info.name);
    FlashFile file(*this);
    uint8_t bytes[128];
    long got = file.open(name, LFS_O_RDONLY) ? long(sizeof bytes) : -1;
    while (got > 0) got = file.read(bytes, sizeof bytes);
    if (got == 0) name[0] = '\0';
  }
  lfs_dir_close(&fs_, &dir);
  return name[0] && lfs_remove(&fs_, name) == 0;
}

uint32_t Flash::usedBytes() {
  const lfs_ssize_t blocks = lfs_fs_size(&fs_);
  return blocks < 0 ? totalBytes() : uint32_t(blocks) * blockBytes;
}

int Flash::read(const lfs_config* c, lfs_block_t block, lfs_off_t off, void* data, lfs_size_t size) {
  const Flash& self = *static_cast<Flash*>(c->context);
  return esp_partition_read(self.partition_, block * blockBytes + off, data, size) == ESP_OK ? 0 : LFS_ERR_IO;
}
int Flash::program(const lfs_config* c, lfs_block_t block, lfs_off_t off, const void* data, lfs_size_t size) {
  const Flash& self = *static_cast<Flash*>(c->context);
  std::unique_lock<std::mutex> burst(flashGate(), std::defer_lock);
  if (self.paced_) burst.lock();
  return esp_partition_write(self.partition_, block * blockBytes + off, data, size) == ESP_OK ? 0 : LFS_ERR_IO;
}
int Flash::erase(const lfs_config* c, lfs_block_t block) {
  Flash& self = *static_cast<Flash*>(c->context);
  {
    std::unique_lock<std::mutex> burst(flashGate(), std::defer_lock);
    if (self.paced_) burst.lock();
    if (esp_partition_erase_range(self.partition_, block * blockBytes, blockBytes) != ESP_OK) return LFS_ERR_IO;
  }
  if (self.paced_) vTaskDelay(pdMS_TO_TICKS(restMs));
  if (block < 2) self.rootErased_ |= uint8_t(1 << block);
  return use(&self, block);
}
int Flash::sync(const lfs_config*) { return 0; }

bool FlashFile::open(const char* path, int flags) {
  close();
  config_.buffer = cache_;
  error_ = 0;
  return open_ = note(lfs_file_opencfg(fs_, &file_, path, flags, &config_));
}
bool FlashFile::append(const void* data, size_t size) {
  return open_ && note(lfs_file_write(fs_, &file_, data, lfs_size_t(size)));
}
bool FlashFile::trim(uint32_t want) {
  const uint32_t is = size();
  return open_ && is >= want && (is == want || note(lfs_file_truncate(fs_, &file_, lfs_off_t(want))));
}
bool FlashFile::sync() { return open_ && note(lfs_file_sync(fs_, &file_)); }
bool FlashFile::close() {
  if (!open_) return true;
  open_ = false;
  return note(lfs_file_close(fs_, &file_));
}
long FlashFile::read(void* data, size_t size) { return open_ ? lfs_file_read(fs_, &file_, data, lfs_size_t(size)) : -1; }
bool FlashFile::seek(uint32_t at) {
  return open_ && note(lfs_file_seek(fs_, &file_, lfs_soff_t(at), LFS_SEEK_SET));
}
bool FlashFile::note(int result) {
  if (result < 0 && !error_) error_ = result;
  return result >= 0;
}
uint32_t FlashFile::size() {
  const lfs_soff_t n = open_ ? lfs_file_size(fs_, &file_) : 0;
  return n > 0 ? uint32_t(n) : 0;
}

}  // namespace clover
