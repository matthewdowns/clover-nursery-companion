#include "CareLog.h"
#include <esp_heap_caps.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <new>
#include "../core/FlashGate.h"

namespace clover {

namespace {

constexpr uint8_t fieldFormat = 16;
constexpr uint8_t fieldFirstSeq = 17;
constexpr uint32_t burstBytes = 4096;  // One block at a time, so the main loop gets a turn between them

void nameOf(uint32_t number, char (&out)[32]) { snprintf(out, sizeof out, "care/%05lu.log", (unsigned long)number); }

uint32_t hashOf(uint64_t id) { return uint32_t(id ^ id >> 32) * 2654435761u; }

}  // namespace

CareLog::~CareLog() {
  while (segmentCount_) release(segments_[segmentCount_ - 1]);
  heap_caps_free(slots_);
  heap_caps_free(table_);
  heap_caps_free(start_);
}

void CareLog::begin(uint32_t (*random)()) {
  random_ = random;
  state_ = State::Failed;
  if (!flash_.ready()) return;
  void* room = heap_caps_malloc(sizeof(Draft), MALLOC_CAP_SPIRAM);
  if (!room) return;
  start_ = new (room) Draft;
  std::lock_guard<std::mutex> files(flash_.lock());
  lfs_t* fs = flash_.fs();
  lfs_info info;
  if (lfs_stat(fs, "care", &info) == LFS_ERR_NOENT) {
    std::lock_guard<std::mutex> burst(flashGate());
    if (lfs_mkdir(fs, "care") != 0) return;
  }
  // Numbers only grow, so the files are found by counting up from the lowest.
  uint32_t low = UINT32_MAX, high = 0;
  lfs_dir_t dir;
  if (lfs_dir_open(fs, &dir, "care") != 0) return;
  int got;
  while ((got = lfs_dir_read(fs, &dir, &info)) > 0) {
    if (info.type != LFS_TYPE_REG || !strstr(info.name, ".log")) continue;
    const uint32_t number = uint32_t(strtoul(info.name, nullptr, 10));
    if (number < low) low = number;
    if (number > high) high = number;
  }
  lfs_dir_close(fs, &dir);
  if (got < 0) return;
  loadNumber_ = high ? low : 1;
  loadLast_ = high;
  nextNumber_ = high + 1;
  state_ = State::Loading;
}

void CareLog::loadSome() {
  if (state_ != State::Loading) return;
  if (!loadStep()) {
    state_ = State::Failed;
    return;
  }
  if (loadOpen_ || loadNumber_ <= loadLast_) return;
  nextSeq_ = seq_ + 1;
  if (!storeId_ && readOnly_ == ReadOnly::No) {
    // A new Clover, or one whose every header is damaged. The ID goes out in a file now, so it stays
    // the same from here on.
    while (!storeId_) storeId_ = uint64_t(random_()) << 32 | random_();
    if (!startSegment(0, mostBlocks()) || commit() != Saved::Yes) {
      storeId_ = 0;
      state_ = State::Failed;
      return;
    }
  }
  used_ = blocks() * blockBytes;
  state_ = State::Ready;
}

// Reads the next piece of the file being loaded, or opens the next file. A file that can't be read is
// counted, and makes the log read-only: missing records must never look like records that never were.
// False if there's no memory for the log.
bool CareLog::loadStep() {
  if (!loadOpen_ && loadNumber_ > loadLast_) return true;
  char name[32];
  nameOf(loadNumber_, name);
  std::lock_guard<std::mutex> files(flash_.lock());
  FlashFile file(flash_);
  if (!file.open(name, LFS_O_RDONLY)) {
    if (loadOpen_) endFile(true);
    else if (file.error() != LFS_ERR_NOENT) {
      ++lost_;
      readOnly_ = ReadOnly::Unreadable;
      ++loadNumber_;
    } else {
      ++loadNumber_;
    }
    return true;
  }
  if (!loadOpen_) {
    loadSize_ = file.size();
    if (loadSize_ == 0) {  // A save that failed before its first byte
      ++loadNumber_;
      return true;
    }
    if (loadSize_ > fileMax) {
      ++lost_;
      readOnly_ = ReadOnly::Unreadable;
      ++loadNumber_;
      return true;
    }
    Segment* segment = add(loadNumber_);
    if (!segment) return false;
    segment->firstSeq = seq_ + 1;  // Until its header says
    loadOpen_ = true;
    loadRead_ = loadParsed_ = loadBad_ = 0;
  }
  Segment& segment = segments_[segmentCount_ - 1];
  const uint32_t part = loadSize_ - loadRead_ < loadBytes ? loadSize_ - loadRead_ : loadBytes;
  if (!file.seek(loadRead_) || file.read(segment.bytes + loadRead_, part) != long(part)) {
    if (!parse(segment, true)) return false;  // What did arrive
    endFile(true);
    return true;
  }
  loadRead_ += part;
  const bool whole = loadRead_ == loadSize_;
  if (!parse(segment, whole)) return false;
  if (whole) endFile(false);
  return true;
}

void CareLog::endFile(bool lost) {
  if (lost) {
    ++lost_;
    readOnly_ = ReadOnly::Unreadable;
  }
  // Damaged records had seqs too, and phones may have seen them. This is at least as many.
  if (loadBad_) seq_ = seq_ + loadBad_ / leastRecord + 1;
  bad_ = bad_ + loadBad_;
  if (!segments_[segmentCount_ - 1].saved) release(segments_[segmentCount_ - 1]);
  loadOpen_ = false;
  ++loadNumber_;
}

// Indexes the records that have arrived whole, and moves each down over any bad bytes before it.
// CRCs are checked here and never again.
bool CareLog::parse(Segment& segment, bool whole) {
  while (loadParsed_ < loadRead_ && (whole || loadRead_ - loadParsed_ >= recordMax + 16)) {
    const size_t size = Record::sound(segment.bytes + loadParsed_, loadRead_ - loadParsed_);
    if (!size) {
      ++loadBad_;
      ++loadParsed_;
      segment.closed = true;
      continue;
    }
    uint8_t* at = segment.bytes + segment.saved;
    memmove(at, segment.bytes + loadParsed_, size);
    loadParsed_ += uint32_t(size);
    segment.saved += uint32_t(size);
    segment.staged = segment.saved;
    const Record record(at);
    if (record.kind() == kindSegment) {
      storeId_ = record.id();
      segment.firstSeq = record.value(fieldFirstSeq, segment.firstSeq);
      if (record.value(fieldFormat, 1) > formatVersion && readOnly_ == ReadOnly::No) readOnly_ = ReadOnly::Newer;
      continue;
    }
    const uint32_t seq = segment.firstSeq + record.seqStep();
    if (!index(at, seq)) return false;
    if (seq > seq_) seq_ = seq;
  }
  return true;
}

CareLog::Segment* CareLog::add(uint32_t number) {
  if (segmentCount_ == maxSegments) return nullptr;
  uint8_t* bytes = static_cast<uint8_t*>(heap_caps_malloc(fileMax, MALLOC_CAP_SPIRAM));
  if (!bytes) return nullptr;
  Segment& segment = segments_[segmentCount_++];
  segment = Segment();
  segment.bytes = bytes;
  segment.number = number;
  return &segment;
}

void CareLog::release(Segment& last) {
  heap_caps_free(last.bytes);
  last = Segment();
  --segmentCount_;
}

uint32_t CareLog::mostBlocks() const {
  return uint32_t(uint64_t(flash_.totalBytes() / blockBytes) * share_ / wholeShare);
}

uint32_t CareLog::blocks() const {
  uint32_t blocks = 0;
  for (uint32_t i = 0; i < segmentCount_; ++i) {
    blocks += (segments_[i].staged + (fileMax - segmentBytes) + blockBytes - 1) / blockBytes;
  }
  return blocks;
}

bool CareLog::startSegment(uint32_t utc, uint32_t most) {
  if (blocks() + 1 > most) return false;
  Segment* segment = add(nextNumber_);
  if (!segment) return false;
  ++nextNumber_;
  segment->firstSeq = nextSeq_;
  start_->clear();
  start_->kind = kindSegment;
  start_->id = storeId_;
  start_->at = utc;
  start_->set(fieldFormat, formatVersion);
  start_->set(fieldFirstSeq, nextSeq_);
  const size_t size = start_->encode(0, segment->bytes, segmentBytes);
  memcpy(segment->bytes + size, segment->bytes, size);
  segment->staged = uint32_t(2 * size);
  return size > 0;
}

uint32_t CareLog::stage(const Draft& draft, uint32_t utc, Use use) {
  if (state_ != State::Ready || readOnly_ != ReadOnly::No) return 0;
  const uint32_t most = mostBlocks() - uint32_t(use);
  for (int attempt = 0; attempt < 2; ++attempt) {
    Segment* segment = segmentCount_ ? &segments_[segmentCount_ - 1] : nullptr;
    if (segment && !segment->closed) {
      const size_t size = draft.encode(nextSeq_ - segment->firstSeq, segment->bytes + segment->staged,
                                       segmentBytes - segment->staged);
      if (size) {
        segment->staged += uint32_t(size);
        if (blocks() > most) {
          segment->staged -= uint32_t(size);
          return 0;
        }
        return nextSeq_++;
      }
    }
    if (attempt == 0 && !startSegment(utc, most)) return 0;
  }
  return 0;
}

CareLog::Saved CareLog::commit() {
  for (uint32_t s = 0; s < segmentCount_; ++s) {
    Segment& segment = segments_[s];
    if (segment.staged == segment.saved) continue;
    const Saved saved = save(segment);
    if (saved != Saved::Yes) {
      dropStaged(s);
      return saved;
    }
    for (uint32_t i = segment.saved; i < segment.staged;) {
      const uint8_t* at = segment.bytes + i;
      const Record record(at);
      const uint32_t seq = segment.firstSeq + record.seqStep();
      i += uint32_t(Record::size(at));
      if (record.kind() == kindSegment) continue;
      index(at, seq);
      seq_ = seq;
    }
    segment.saved = segment.staged;
  }
  used_ = blocks() * blockBytes;
  return Saved::Yes;
}

CareLog::Saved CareLog::save(Segment& segment) {
  // The index must have room before the save, so a confirmed entry is never missing from it.
  uint32_t more = 0;
  for (uint32_t i = segment.saved; i < segment.staged; ++more) i += uint32_t(Record::size(segment.bytes + i));
  while (entries_ + more > room_) {
    if (!rehash(room_ ? room_ * 2 : 1024)) return Saved::Full;
  }
  char name[32];
  nameOf(segment.number, name);
  std::lock_guard<std::mutex> files(flash_.lock());
  FlashFile file(flash_);
  bool ok;
  {
    std::lock_guard<std::mutex> burst(flashGate());
    if (!flash_.ready() && !flash_.remount()) return Saved::No;
    if (leftover_ && leftover_ != segment.number && !tidy()) return Saved::No;
    leftover_ = segment.number;  // Until this save is known to be whole
    ok = file.open(name, LFS_O_WRONLY | LFS_O_CREAT | LFS_O_APPEND) && file.trim(segment.saved);
  }
  for (uint32_t i = segment.saved; ok && i < segment.staged;) {
    const uint32_t part = segment.staged - i < burstBytes ? segment.staged - i : burstBytes;
    std::lock_guard<std::mutex> burst(flashGate());
    ok = file.append(segment.bytes + i, part);
    i += part;
  }
  std::lock_guard<std::mutex> burst(flashGate());
  ok = ok && file.sync();
  const int why = file.error();
  ok = file.close() && ok;
  if (ok) {
    leftover_ = 0;
    return Saved::Yes;
  }
  flash_.remount();
  return why == LFS_ERR_NOSPC ? Saved::Full : Saved::No;
}

// A save that failed may have reached flash all the same. Its seqs are used again, so its records must
// go before another file is written. Without this, they'd be back after a restart.
bool CareLog::tidy() {
  char name[32];
  nameOf(leftover_, name);
  uint32_t keep = 0;
  for (uint32_t s = 0; s < segmentCount_; ++s) {
    if (segments_[s].number == leftover_) keep = segments_[s].saved;
  }
  bool ok;
  if (keep) {
    FlashFile file(flash_);
    ok = file.open(name, LFS_O_WRONLY | LFS_O_APPEND) && file.trim(keep) && file.sync();
    ok = file.close() && ok;
  } else {
    const int removed = lfs_remove(flash_.fs(), name);
    ok = removed == 0 || removed == LFS_ERR_NOENT;
  }
  if (!ok) flash_.remount();
  return ok;
}

// The seqs and the file numbers are used again. That's safe: nothing was confirmed or shown, and the
// next save first cuts off or removes whatever reached flash.
void CareLog::dropStaged(uint32_t from) {
  while (segmentCount_ && !segments_[segmentCount_ - 1].saved) {
    nextNumber_ = segments_[segmentCount_ - 1].number;
    release(segments_[segmentCount_ - 1]);
  }
  for (uint32_t s = from; s < segmentCount_; ++s) segments_[s].staged = segments_[s].saved;
  nextSeq_ = seq_ + 1;
  used_ = blocks() * blockBytes;
}

const CareLog::Slot* CareLog::find(uint64_t id) const {
  if (!room_) return nullptr;
  const uint32_t mask = room_ * 2 - 1;
  for (uint32_t at = hashOf(id) & mask; table_[at]; at = (at + 1) & mask) {
    const Slot& slot = slots_[table_[at] - 1];
    if (slot.id == id) return &slot;
  }
  return nullptr;
}

bool CareLog::rehash(uint32_t want) {
  Slot* slots = static_cast<Slot*>(heap_caps_realloc(slots_, want * sizeof(Slot), MALLOC_CAP_SPIRAM));
  if (!slots) return false;
  slots_ = slots;
  uint32_t* table = static_cast<uint32_t*>(heap_caps_realloc(table_, want * 2 * sizeof(uint32_t), MALLOC_CAP_SPIRAM));
  if (!table) return false;
  table_ = table;
  room_ = want;
  memset(table_, 0, want * 2 * sizeof(uint32_t));
  const uint32_t mask = want * 2 - 1;
  for (uint32_t i = 0; i < entries_; ++i) {
    uint32_t at = hashOf(slots_[i].id) & mask;
    while (table_[at]) at = (at + 1) & mask;
    table_[at] = i + 1;
  }
  return true;
}

bool CareLog::index(const uint8_t* frame, uint32_t seq) {
  const uint64_t id = Record(frame).id();
  if (Slot* slot = const_cast<Slot*>(find(id))) {
    slot->record = frame;
    slot->seq = seq;
    return true;
  }
  if (entries_ == room_ && !rehash(room_ ? room_ * 2 : 1024)) return false;
  slots_[entries_] = {id, frame, seq};
  const uint32_t mask = room_ * 2 - 1;
  uint32_t at = hashOf(id) & mask;
  while (table_[at]) at = (at + 1) & mask;
  table_[at] = ++entries_;
  return true;
}

Record CareLog::latest(uint64_t id) const {
  Record staged;
  for (uint32_t s = 0; s < segmentCount_; ++s) {
    const Segment& segment = segments_[s];
    for (uint32_t i = segment.saved; i < segment.staged; i += uint32_t(Record::size(segment.bytes + i))) {
      const Record record(segment.bytes + i);
      if (record.kind() != kindSegment && record.id() == id) staged = record;
    }
  }
  if (staged.present()) return staged;
  const Slot* slot = find(id);
  return slot ? Record(slot->record) : Record();
}

Record CareLog::version(uint64_t id, uint32_t rev) const {
  Record found;
  changes(0, [&](uint32_t, const Record& record, bool) {
    if (record.id() == id && record.rev() == rev) found = record;
    return true;
  });
  return found;
}

}  // namespace clover
