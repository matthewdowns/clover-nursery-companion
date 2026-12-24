#include "CareLog.h"
#include <Preferences.h>
#include <esp_heap_caps.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <algorithm>
#include <new>
#include "../core/FlashGate.h"
#include "Settings.h"

namespace clover {

namespace {

constexpr uint8_t fieldFormat = 16;
constexpr uint8_t fieldFirstSeq = 17;
constexpr const char* overSpace = "startover";
constexpr const char* overKey = "mark";
constexpr uint32_t burstBytes = 4096;  // One block at a time, so the main loop gets a turn between them

uint32_t hashOf(uint64_t id) { return uint32_t(id ^ id >> 32) * 2654435761u; }

}  // namespace

CareLog::~CareLog() {
  while (segmentCount_) release(segments_[segmentCount_ - 1]);
  heap_caps_free(slots_);
  heap_caps_free(table_);
  heap_caps_free(start_);
  heap_caps_free(packedFile_);
  unpacker_.end();
  job_.end();
}

void CareLog::nameOf(uint32_t number, const char* end, char (&out)[32]) {
  snprintf(out, sizeof out, "care/%05lu.%s", (unsigned long)number, end);
}

void CareLog::begin(uint32_t (*random)()) {
  random_ = random;
  state_ = State::Failed;
  if (flash_.state() == Flash::State::NoPartition) return;
  over_ = readOver();
  if (!over_.erasing && !flash_.ready()) return;
  void* room = heap_caps_malloc(sizeof(Draft), MALLOC_CAP_SPIRAM);
  if (!room) return;
  start_ = new (room) Draft;
  // Before the log's own mark, which would take the missing files for damage.
  if (over_.erasing) {
    std::lock_guard<std::mutex> files(flash_.lock());
    flash_.distrust();
    state_ = State::Erasing;
    return;
  }
  mark_ = readMark();
  std::lock_guard<std::mutex> files(flash_.lock());
  uint32_t low, high;
  const int found = findFiles(low, high);
  // Without its files, a log that held something mustn't start again as a new one: phones would take
  // that for a new Clover, and the old files' blocks would be written over.
  if ((found != 0 && found != LFS_ERR_NOENT) || (!high && mark_.seq)) {
    flash_.distrust();
    return;
  }
  if (!high || !mark_.storeId) {
    std::lock_guard<std::mutex> burst(flashGate());
    if (!flash_.makeFolders()) return;
  }
  loadNumber_ = high ? low : 1;
  loadLast_ = high;
  nextNumber_ = high + 1;
  state_ = State::Loading;
}

// Numbers only grow, so the files are found by counting up from the lowest. `high` is 0 if there are none.
int CareLog::findFiles(uint32_t& low, uint32_t& high) {
  low = UINT32_MAX;
  high = 0;
  lfs_t* fs = flash_.fs();
  lfs_info info;
  lfs_dir_t dir;
  int got = lfs_dir_open(fs, &dir, "care");
  if (got != 0) return got;
  while ((got = lfs_dir_read(fs, &dir, &info)) > 0) {
    if (info.type != LFS_TYPE_REG || (!strstr(info.name, ".log") && !strstr(info.name, ".z"))) continue;
    const uint32_t number = uint32_t(strtoul(info.name, nullptr, 10));
    if (number < low) low = number;
    if (number > high) high = number;
  }
  lfs_dir_close(fs, &dir);
  return got;
}

CareLog::Mark CareLog::readMark() {
  Mark mark;
  Preferences flash;
  char text[32] = "";
  if (!flash.begin(markSpace, true, Settings::partition)) return mark;
  if (flash.isKey(markKey)) flash.getString(markKey, text, sizeof text);
  flash.end();
  unsigned long high, low, seq;
  if (sscanf(text, "%8lx%8lx %lu", &high, &low, &seq) != 3) return mark;
  mark.storeId = uint64_t(high) << 32 | low;
  mark.seq = uint32_t(seq);
  return mark;
}

// "erasing <from> <to> <phone>", then "erased <from> <to> <phone>" in the same place, so the promise is
// kept and where this store came from is known at one and the same moment.
CareLog::Over CareLog::readOver() {
  Over over;
  Preferences flash;
  char text[64] = "", word[8];
  if (!flash.begin(overSpace, true, Settings::partition)) return over;
  if (flash.isKey(overKey)) flash.getString(overKey, text, sizeof text);
  flash.end();
  unsigned long from[2], to[2], phone;
  if (sscanf(text, "%7s %8lx%8lx %8lx%8lx %lu", word, &from[0], &from[1], &to[0], &to[1], &phone) != 6) return over;
  over.erasing = strcmp(word, "erasing") == 0;
  over.from = uint64_t(from[0]) << 32 | from[1];
  over.to = uint64_t(to[0]) << 32 | to[1];
  over.phone = uint32_t(phone);
  return over;
}

bool CareLog::writeOver(const Over& over) {
  char text[64];
  snprintf(text, sizeof text, "%s %08lx%08lx %08lx%08lx %lu", over.erasing ? "erasing" : "erased",
           (unsigned long)(over.from >> 32), (unsigned long)(over.from & UINT32_MAX), (unsigned long)(over.to >> 32),
           (unsigned long)(over.to & UINT32_MAX), (unsigned long)over.phone);
  std::lock_guard<std::mutex> burst(flashGate());
  Preferences flash;
  const bool saved = flash.begin(overSpace, false, Settings::partition) && flash.putString(overKey, text) == strlen(text);
  flash.end();
  if (saved) return true;
  // It may have been stored all the same, and what flash says is what the next start will do.
  const Over is = readOver();
  return is.erasing == over.erasing && is.from == over.from && is.to == over.to && is.phone == over.phone;
}

bool CareLog::startOver(uint32_t phone) {
  if (state_ != State::Ready) return false;
  Over over;
  over.erasing = true;
  over.from = storeId_;
  over.phone = phone;
  while (!over.to || over.to == storeId_) over.to = uint64_t(random_()) << 32 | random_();
  if (!writeOver(over)) return false;
  over_ = over;
  state_ = State::Erasing;
  step_ = Step::Wipe;
  clear();
  return true;
}

// As a log that has loaded nothing yet
void CareLog::clear() {
  while (segmentCount_) release(segments_[segmentCount_ - 1]);
  job_.end();
  entries_ = 0;
  if (table_) memset(table_, 0, room_ * 2 * sizeof(uint32_t));
  nextNumber_ = nextSeq_ = 1;
  leftover_ = 0;
  share_ = careShare;
  storeId_ = 0;
  mark_ = Mark();
  seq_ = bad_ = lost_ = missing_ = used_ = 0;
  readOnly_ = ReadOnly::No;
}

CareLog::Erasing CareLog::eraseSome(const std::function<bool(uint32_t phone)>& forgetPhones) {
  if (state_ != State::Erasing) return Erasing::Done;
  switch (step_) {
    case Step::Wipe: {
      std::lock_guard<std::mutex> files(flash_.lock());
      if (flash_.ready()) flash_.distrust();
      switch (flash_.wipeSome()) {
        case Flash::Wiped::Some: return Erasing::Looked;
        case Flash::Wiped::Block: return Erasing::Erased;
        case Flash::Wiped::Failed: return Erasing::Refused;
        case Flash::Wiped::All: break;
      }
      step_ = Step::Renew;
      return Erasing::Looked;
    }
    case Step::Renew: {
      bool made;
      {
        std::lock_guard<std::mutex> files(flash_.lock());
        made = flash_.renew();
      }
      // The log's own mark is written again here, which forgets the old store's.
      if (made && startStore(over_.to) && mark_.storeId == over_.to) {
        step_ = Step::Phones;
        return Erasing::Looked;
      }
      clear();
      std::lock_guard<std::mutex> files(flash_.lock());
      flash_.distrust();
      step_ = Step::Wipe;
      return Erasing::Refused;
    }
    case Step::Phones:
      if (forgetPhones && !forgetPhones(over_.phone)) return Erasing::Refused;
      step_ = Step::Finish;
      return Erasing::Looked;
    case Step::Finish: break;
  }
  Over over = over_;
  over.erasing = false;
  if (!writeOver(over)) return Erasing::Refused;
  over_ = over;
  used_ = blocks() * blockBytes;
  state_ = State::Ready;
  return Erasing::Done;
}

// The ID goes out in a file now, so it stays the same from here on.
bool CareLog::startStore(uint64_t id) {
  storeId_ = id;
  if (startSegment(0, mostBlocks()) && commit() == Saved::Yes) return true;
  storeId_ = 0;
  return false;
}

// If this can't be stored, saving goes on: the mark is only there to show damage.
void CareLog::writeMark() {
  char text[32];
  snprintf(text, sizeof text, "%08lx%08lx %lu", (unsigned long)(storeId_ >> 32), (unsigned long)(storeId_ & UINT32_MAX),
           (unsigned long)seq_.load());
  std::lock_guard<std::mutex> burst(flashGate());
  Preferences flash;
  if (flash.begin(markSpace, false, Settings::partition) && flash.putString(markKey, text) == strlen(text)) {
    mark_.storeId = storeId_;
    mark_.seq = seq_;
  }
  flash.end();
}

CareLog::Erased CareLog::erase() {
  if (state_ == State::Erasing) return Erased::No;  // The store task is at it.
  if (flash_.state() != Flash::State::Damaged) return Erased::Readable;
  std::lock_guard<std::mutex> files(flash_.lock());
  {
    std::lock_guard<std::mutex> burst(flashGate());
    if (flash_.remount()) {
      uint32_t low, high;
      const int found = findFiles(low, high);
      flash_.distrust();  // Until the restart
      if (found == 0 && high) return Erased::Readable;
    }
  }
  if (!writeSweep(true)) return Erased::No;  // A new file system only forgets the old blocks.
  std::lock_guard<std::mutex> burst(flashGate());
  if (!flash_.format()) return Erased::No;
  state_ = State::Failed;  // What memory still holds is gone too, until the restart.
  Preferences flash;
  const bool forgotten =
      flash.begin(markSpace, false, Settings::partition) && (!flash.isKey(markKey) || flash.remove(markKey));
  flash.end();
  return forgotten ? Erased::Yes : Erased::No;
}

// Whatever had the seqs up to this one was confirmed, and isn't there.
void CareLog::skipTo(uint32_t seq) {
  if (seq <= seq_) return;
  missing_ = missing_ + (seq - seq_);
  seq_ = seq;
}

void CareLog::loadSome() {
  if (state_ != State::Loading) return;
  if (!loadStep()) {
    state_ = State::Failed;
    return;
  }
  if (loadOpen_ || loadNumber_ <= loadLast_) return;
  if (!storeId_) storeId_ = mark_.storeId;  // If every header is damaged
  if (storeId_ && storeId_ == mark_.storeId && mark_.seq > seq_) {
    skipTo(mark_.seq);
    // The next save starts a new file, whose header then shows the gap for good.
    if (segmentCount_) segments_[segmentCount_ - 1].closed = true;
  }
  nextSeq_ = seq_ + 1;
  if (readOnly_ == ReadOnly::No) {
    std::lock_guard<std::mutex> files(flash_.lock());
    std::lock_guard<std::mutex> burst(flashGate());
    if (!flash_.mend("room")) readOnly_ = ReadOnly::Unreadable;
  }
  if (!storeId_ && readOnly_ == ReadOnly::No) {
    // A new Clover
    uint64_t id = 0;
    while (!id) id = uint64_t(random_()) << 32 | random_();
    if (!startStore(id)) {
      state_ = State::Failed;
      return;
    }
  } else if (storeId_ && (storeId_ != mark_.storeId || seq_ > mark_.seq)) {
    writeMark();
  }
  used_ = blocks() * blockBytes;
  state_ = State::Ready;
}

// Reads the next piece of the file being loaded, or opens the next file. A file that can't be read is
// counted, and makes the log read-only: missing records must never look like records that never were.
// False if there's no memory for the log.
bool CareLog::loadStep() {
  if (!loadOpen_ && loadNumber_ > loadLast_) return true;
  if (packedFile_) return loadPacked();
  char name[32];
  nameOf(loadNumber_, "log", name);
  std::lock_guard<std::mutex> files(flash_.lock());
  FlashFile file(flash_);
  bool isPacked = false;
  if (!file.open(name, LFS_O_RDONLY) && !loadOpen_ && file.error() == LFS_ERR_NOENT) {
    nameOf(loadNumber_, "z", name);
    isPacked = file.open(name, LFS_O_RDONLY);
  }
  if (!file.isOpen()) {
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
    if (isPacked) {
      segment->packed = packedSize_ = loadSize_;
      segment->closed = true;
      packedRead_ = loadSize_ = 0;
      packedLost_ = false;
      packedFile_ = static_cast<uint8_t*>(heap_caps_malloc(packedSize_, MALLOC_CAP_SPIRAM));
      return packedFile_;
    }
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

// The next piece of a packed file: read it, then unpack it, then index its records. They're only looked at
// once all are unpacked, because parse() may move them, and unpacking still refers to them.
bool CareLog::loadPacked() {
  Segment& segment = segments_[segmentCount_ - 1];
  if (packedRead_ < packedSize_ && !packedLost_) {
    char name[32];
    nameOf(loadNumber_, "z", name);
    std::lock_guard<std::mutex> files(flash_.lock());
    FlashFile file(flash_);
    const uint32_t part = packedSize_ - packedRead_ < loadBytes ? packedSize_ - packedRead_ : loadBytes;
    packedLost_ = !file.open(name, LFS_O_RDONLY) || !file.seek(packedRead_) ||
                  file.read(packedFile_ + packedRead_, part) != long(part);
    if (!packedLost_) packedRead_ += part;
    return true;
  }
  if (!loadSize_) {
    uint32_t size = segmentBytes;
    const packed::Header header = packed::look(packedFile_, packedRead_, size);
    if (header == packed::Header::Newer) {
      if (readOnly_ == ReadOnly::No) readOnly_ = ReadOnly::Newer;
    } else {
      if (!unpacker_.begun() && !unpacker_.begin()) return false;
      // Past a damaged header, the data may still be whole.
      const packed::Went went = unpacker_.some(packedFile_, packedRead_, segment.bytes, fileMax);
      if (went == packed::Went::On) return true;
      loadSize_ = unpacker_.done;
      const bool ended = went == packed::Went::Done && header == packed::Header::Damaged;
      if (!ended && loadSize_ < size) loadBad_ += size - loadSize_;
      if (header == packed::Header::Damaged) loadBad_ += packed::headerBytes;
      unpacker_.end();
    }
  }
  loadRead_ += loadSize_ - loadRead_ < loadBytes ? loadSize_ - loadRead_ : loadBytes;
  const bool whole = loadRead_ == loadSize_;
  if (!parse(segment, whole)) return false;
  if (whole) endFile(packedLost_);
  return true;
}

void CareLog::endFile(bool lost) {
  heap_caps_free(packedFile_);
  packedFile_ = nullptr;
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
      if (segment.firstSeq) skipTo(segment.firstSeq - 1);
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

void CareLog::widen() {
  share_ = wideShare;
  used_ = blocks() * blockBytes;
}

uint32_t CareLog::flashBlocks() const {
  uint32_t blocks = 0;
  for (uint32_t i = 0; i < segmentCount_; ++i) {
    blocks += blocksOf(segments_[i].packed ? segments_[i].packed : segments_[i].staged);
  }
  return blocks;
}

// How full the log is, for every limit: of its flash, its files or its index, whichever is furthest along. Memory
// limits the last two. A file takes 64 KB of it however small it's packed.
uint32_t CareLog::blocks(uint32_t staged) const {
  if (!segmentCount_) return 0;
  const auto share = [this](uint32_t used, uint32_t all) {
    return (used * (mostBlocks() - uint32_t(Use::Notice)) + all - 1) / all;
  };
  constexpr uint32_t each = fileMax / blockBytes;
  const uint32_t filled = (segmentCount_ - 1) * each + blocksOf(segments_[segmentCount_ - 1].staged);
  return std::max({flashBlocks(), share(filled, maxSegments * each), share(entries_ + staged, maxEntries)});
}

bool CareLog::startSegment(uint32_t utc, uint32_t most) {
  if (blocks() + 1 > most) return false;
  Segment* segment = add(nextNumber_);
  if (!segment) return false;
  ++nextNumber_;
  segment->firstSeq = nextSeq_;
  segment->staged = writeHeader(*start_, utc, storeId_, nextSeq_, segment->bytes);
  return segment->staged > 0;
}

// Twice, in case one is damaged. Returns the size of both.
uint32_t CareLog::writeHeader(Draft& draft, uint32_t utc, uint64_t storeId, uint32_t firstSeq, uint8_t* out) {
  draft.clear();
  draft.kind = kindSegment;
  draft.id = storeId;
  draft.at = utc;
  draft.set(fieldFormat, formatVersion);
  draft.set(fieldFirstSeq, firstSeq);
  const size_t size = draft.encode(0, out, segmentBytes);
  memcpy(out + size, out, size);
  return uint32_t(2 * size);
}

uint32_t CareLog::stage(const Draft& draft, uint32_t utc, Use use) {
  if (state_ != State::Ready || readOnly_ != ReadOnly::No) return 0;
  const uint32_t most = mostBlocks() - uint32_t(use);
  for (int attempt = 0; attempt < 2; ++attempt) {
    Segment* segment = segmentCount_ ? &segments_[segmentCount_ - 1] : nullptr;
    if (segment && !segment->closed && segment->staged < segmentBytes) {
      const size_t size = draft.encode(nextSeq_ - segment->firstSeq, segment->bytes + segment->staged,
                                       segmentBytes - segment->staged);
      if (size) {
        segment->staged += uint32_t(size);
        if (blocks(nextSeq_ - seq_) > most) {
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

uint32_t CareLog::stagedBytes() const {
  uint32_t bytes = 0;
  for (uint32_t s = 0; s < segmentCount_; ++s) bytes += segments_[s].staged - segments_[s].saved;
  return bytes;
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
  if (storeId_ != mark_.storeId || seq_ > mark_.seq) writeMark();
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
  const Saved saved = write(segment);
  if (saved != Saved::Full) return saved;
  // The daily work may hold the last free blocks. A save comes first.
  bool freed;
  {
    std::lock_guard<std::mutex> files(flash_.lock());
    std::lock_guard<std::mutex> burst(flashGate());
    freed = dropNew();
  }
  return freed ? write(segment) : saved;
}

CareLog::Saved CareLog::write(Segment& segment) {
  char name[32];
  nameOf(segment.number, "log", name);
  std::lock_guard<std::mutex> files(flash_.lock());
  FlashFile file(flash_);
  bool ok;
  {
    std::lock_guard<std::mutex> burst(flashGate());
    if (!flash_.ready() && !flash_.remount()) return Saved::No;
    // First it must be known which file this one is. That can change the log's copy, so save it again.
    if (job_.doubt) {
      settleDoubt();
      return Saved::No;
    }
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
  nameOf(leftover_, "log", name);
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
  for (uint32_t s = 0; s < segmentCount_; ++s) {
    const Segment& segment = segments_[s];
    for (uint32_t i = 0; i < segment.staged; i += uint32_t(Record::size(segment.bytes + i))) {
      const Record record(segment.bytes + i);
      if (record.id() == id && record.kind() != kindSegment && record.rev() == rev) found = record;
    }
  }
  return found;
}

}  // namespace clover
