// What the store task does to the log once a day: erases the text of entries removed long ago.
//
//   Begin    remove what an earlier try left behind
//   Notices  give each entry that's due one more version, without its text, so every phone hears of it
//   Look     find a file, newest first, that still holds the text of such an entry
//   Write    write the file again without it, beside the old one
//   Compare  read it back
//   Swap     put it in the old one's place, on flash and in memory
//   Sweep    erase every block that nothing uses, and the folder's own
//
// Each call does one small piece and keeps no file open, so saves come in between, and a power cut or a
// failed write costs at most the file being written. The promise to sweep is stored before the first
// file is written, so the old text is gone for good even if the power goes in between.
#include <Preferences.h>
#include <esp_heap_caps.h>
#include <string.h>
#include <new>
#include "../core/FlashGate.h"
#include "CareLog.h"
#include "Kinds.h"
#include "Settings.h"

namespace clover {

namespace {

constexpr uint32_t daySeconds = 24 * 60 * 60;
constexpr uint8_t noticesAtOnce = 16;       // In one save
constexpr uint32_t compareBytes = 8192;     // Read back in one piece

// What stays of an entry whose text goes: what it was, when, whose, and who removed it.
bool stays(uint8_t field) {
  switch (field) {
    case fieldRev:
    case fieldLength:
    case fieldChildren:
    case fieldLoggedOffset:
    case fieldEditedAt:
    case fieldEditedBy:
    case fieldEditedPhone:
    case fieldRemovedAt:
    case fieldTimeQuality:
    case fieldSource: return true;
    default: return false;
  }
}

bool hasText(const Record& record) {
  if (!record.readable()) return true;
  bool any = false;
  record.each([&](const Field& field) { any |= !stays(field.number); });
  return any;
}

bool dropped(const Record& record) { return record.removed() && (record.flags() & flagTextDropped); }

// Works on records with fields this firmware can't read, too.
void strip(const Record& from, Draft& to) {
  to.clear();
  to.kind = from.kind();
  to.flags = from.flags() | flagTextDropped;
  to.id = from.id();
  to.at = from.at();
  to.zone = from.zone();
  to.by = from.by();
  to.phone = from.phone();
  from.each([&](const Field& field) {
    if (stays(field.number) && !field.bytes) to.set(field.number, field.value);
  });
}

// How much of a file its nth block holds: littlefs keeps pointers in all but the first. Whole blocks at a
// time, so none is written twice.
uint32_t dataIn(uint32_t block) { return 4096 - (block ? 4 * (uint32_t(__builtin_ctz(block)) + 1) : 0); }

}  // namespace

bool CareLog::readSweep() {
  Preferences flash;
  if (!flash.begin(markSpace, true, Settings::partition)) return false;
  const bool due = flash.isKey(sweepKey);
  flash.end();
  return due;
}

bool CareLog::writeSweep(bool due) {
  std::lock_guard<std::mutex> burst(flashGate());
  Preferences flash;
  bool saved = flash.begin(markSpace, false, Settings::partition);
  if (saved && due) saved = flash.putString(sweepKey, "1") == 1;
  if (saved && !due) saved = !flash.isKey(sweepKey) || flash.remove(sweepKey);
  flash.end();
  return saved;
}

void CareLog::Job::end() {
  heap_caps_free(image);
  heap_caps_free(draft);
  *this = Job();
}

CareLog::Tended CareLog::refuse() {
  job_.end();
  return Tended::Refused;
}

CareLog::Tended CareLog::tendSome(uint32_t utc) {
  if (state_ != State::Ready || readOnly_ != ReadOnly::No) {
    job_.end();
    return Tended::Done;
  }
  std::unique_lock<std::mutex> files(flash_.lock());
  if (!flash_.ready()) {
    std::lock_guard<std::mutex> burst(flashGate());
    if (!flash_.remount()) return Tended::Refused;
  }
  if (job_.doubt) {
    if (!settleDoubt()) return Tended::Refused;
    return Tended::Looked;
  }
  Tended done = Tended::Looked;
  switch (job_.at) {
    case Chore::Begin: done = tendBegin(); break;
    case Chore::Notices:
      files.unlock();
      return tendNotices(utc);  // By an ordinary save
    case Chore::Look:
      files.unlock();
      return tendLook();
    case Chore::Write: done = tendWrite(); break;
    case Chore::Compare: done = tendCompare(); break;
    case Chore::Swap: done = tendSwap(); break;
    case Chore::Sweep:
      switch (flash_.sweepSome("care")) {
        case Flash::Wiped::Some: return Tended::Looked;
        case Flash::Wiped::Block: return Tended::Worked;
        case Flash::Wiped::Failed: done = Tended::Refused; break;
        case Flash::Wiped::All:
          writeSweep(false);  // If this can't be stored, tomorrow finds nothing left to erase.
          job_.end();
          return Tended::Done;
      }
      break;
  }
  if (done == Tended::Refused && !job_.doubt) {
    // After a failed write, littlefs's own copy may no longer match flash.
    std::lock_guard<std::mutex> burst(flashGate());
    flash_.remount();
    dropNew();
    return refuse();
  }
  return done;
}

// Gives back the space of a file being written, and leaves it for another day. True if there was one.
// Needs flash_.lock() and the gate.
bool CareLog::dropNew() {
  if (!job_.image || job_.doubt || !flash_.ready()) return false;
  char name[32];
  nameOf(segments_[job_.segment].number, "new", name);
  job_.end();
  return lfs_remove(flash_.fs(), name) == 0;
}

CareLog::Tended CareLog::tendBegin() {
  if (!job_.draft) {
    void* room = heap_caps_malloc(sizeof(Draft), MALLOC_CAP_SPIRAM);
    if (!room) return Tended::Refused;
    job_.draft = new (room) Draft;
    job_.sweep = job_.due = readSweep();
  }
  char name[32] = "";
  lfs_dir_t dir;
  lfs_info info;
  if (lfs_dir_open(flash_.fs(), &dir, "care") != 0) return Tended::Refused;
  int got = 0;
  while (!name[0] && (got = lfs_dir_read(flash_.fs(), &dir, &info)) > 0) {
    if (info.type == LFS_TYPE_REG && strstr(info.name, ".new")) snprintf(name, sizeof name, "care/%.20s", info.name);
  }
  lfs_dir_close(flash_.fs(), &dir);
  if (name[0]) {
    Flash::Paced paced(flash_);
    return lfs_remove(flash_.fs(), name) == 0 ? Tended::Worked : Tended::Refused;
  }
  if (got < 0) return Tended::Refused;
  job_.at = Chore::Notices;
  job_.segment = 0;
  return Tended::Looked;
}

// An entry removed while the time was unknown gets the time now, and its days count from then.
CareLog::Tended CareLog::tendNotices(uint32_t utc) {
  if (job_.segment >= segmentCount_) {
    job_.at = Chore::Look;
    return Tended::Looked;
  }
  const Segment& segment = segments_[job_.segment];
  Draft& draft = *job_.draft;
  uint8_t staged = 0;
  bool full = false;
  for (uint32_t i = 0; i < segment.saved && staged < noticesAtOnce && !full;) {
    const Record record(segment.bytes + i);
    i += uint32_t(Record::size(segment.bytes + i));
    if (record.kind() == kindSegment || !kinds::textGoes(record.kind())) continue;
    const Record last = latest(record.id());
    if (!last.removed() || !hasText(record)) continue;
    if (dropped(last)) {
      job_.due = true;
      continue;
    }
    if (!utc) continue;
    const uint32_t removedAt = last.value(fieldRemovedAt);
    if (!removedAt || removedAt > utc + daySeconds) {
      if (!draft.copy(last)) continue;
      draft.set(fieldRemovedAt, utc);
    } else {
      if (utc < removedAt || utc - removedAt < textKeptSeconds) continue;
      strip(last, draft);
    }
    draft.set(fieldRev, last.rev() + 1);
    if (stage(draft, utc, Use::Notice)) ++staged;
    else full = true;
  }
  if (staged) {
    switch (commit()) {
      case Saved::Yes: break;
      case Saved::Full: full = true; break;
      case Saved::No: return refuse();
    }
  }
  if (full) job_.at = Chore::Look;  // With what there is. Writing files again makes room for the rest.
  else if (!staged) ++job_.segment;
  else job_.due = true;
  if (job_.at == Chore::Look || job_.segment >= segmentCount_) {
    job_.at = Chore::Look;
    job_.segment = segmentCount_;
  }
  return staged ? Tended::Worked : Tended::Looked;
}

// Newest first, so that a file whose header was lost gets one before an earlier file loses the bad bytes
// that its seqs were counted from.
CareLog::Tended CareLog::tendLook() {
  if (!job_.due || !job_.segment) {
    if (!job_.sweep) {
      job_.end();
      return Tended::Done;
    }
    job_.at = Chore::Sweep;
    flash_.startSweep();
    return Tended::Looked;
  }
  const Segment& segment = segments_[--job_.segment];
  bool header = false, due = false;
  for (uint32_t i = 0; i < segment.saved && !due; i += uint32_t(Record::size(segment.bytes + i))) {
    const Record record(segment.bytes + i);
    if (record.kind() == kindSegment) header = true;
    else due = drops(record);
  }
  if (header && !due) return Tended::Looked;
  // Without its bad bytes, a file no longer shows how far the seqs had gone. The mark does.
  if (seq_ > mark_.seq || storeId_ != mark_.storeId) writeMark();
  if (seq_ > mark_.seq || (!job_.sweep && !writeSweep(true))) return refuse();
  job_.sweep = true;
  if (!makeImage(segment)) return refuse();
  job_.at = Chore::Write;
  return Tended::Looked;
}

// Whether this version still holds what its entry has lost.
bool CareLog::drops(const Record& record) const {
  return kinds::textGoes(record.kind()) && dropped(latest(record.id())) && hasText(record);
}

bool CareLog::makeImage(const Segment& segment) {
  job_.image = static_cast<uint8_t*>(heap_caps_malloc(fileMax, MALLOC_CAP_SPIRAM));
  if (!job_.image) return false;
  Draft& draft = *job_.draft;
  uint32_t size = 0;
  const uint8_t* header = nullptr;
  for (uint32_t i = 0; i < segment.saved && !header; i += uint32_t(Record::size(segment.bytes + i))) {
    if (Record(segment.bytes + i).kind() == kindSegment) header = segment.bytes + i;
  }
  if (header) {
    const uint32_t one = uint32_t(Record::size(header));
    memcpy(job_.image, header, one);
    memcpy(job_.image + one, header, one);
    size = 2 * one;
  } else {
    size = writeHeader(draft, 0, storeId_, segment.firstSeq, job_.image);
  }
  for (uint32_t i = 0; i < segment.saved;) {
    const uint8_t* at = segment.bytes + i;
    const Record record(at);
    uint32_t one = uint32_t(Record::size(at));
    i += one;
    if (record.kind() == kindSegment) continue;
    if (drops(record)) {
      strip(record, draft);
      one = uint32_t(draft.encode(record.seqStep(), job_.image + size, fileMax - size));
      if (!one) return false;
    } else {
      if (size + one > segmentBytes) return false;
      memcpy(job_.image + size, at, one);
    }
    size += one;
  }
  job_.size = size;
  job_.saved = segment.saved;
  job_.done = job_.block = 0;
  return size <= segmentBytes;
}

// One block of the new file. If the old one has grown since, it's begun again.
CareLog::Tended CareLog::tendWrite() {
  if (!stillSo()) return lookAgain();
  char name[32];
  nameOf(segments_[job_.segment].number, "new", name);
  const uint32_t left = job_.size - job_.done, most = dataIn(job_.block), part = left < most ? left : most;
  Flash::Paced paced(flash_);
  FlashFile file(flash_);
  const int start = job_.done ? LFS_O_APPEND : LFS_O_CREAT | LFS_O_TRUNC;
  bool ok = file.open(name, LFS_O_WRONLY | start) && file.size() == job_.done;
  ok = ok && file.append(job_.image + job_.done, part) && file.sync();
  ok = file.close() && ok;
  if (!ok) return Tended::Refused;
  job_.done += part;
  ++job_.block;
  if (job_.done == job_.size) {
    job_.at = Chore::Compare;
    job_.done = 0;
  }
  return Tended::Worked;
}

CareLog::Tended CareLog::tendCompare() {
  if (!stillSo()) return lookAgain();
  char name[32];
  nameOf(segments_[job_.segment].number, "new", name);
  FlashFile file(flash_);
  if (!file.open(name, LFS_O_RDONLY) || file.size() != job_.size || !file.seek(job_.done)) return Tended::Refused;
  uint8_t bytes[512];
  for (uint32_t read = 0; read < compareBytes && job_.done < job_.size; read += sizeof bytes) {
    const uint32_t left = job_.size - job_.done, part = left < sizeof bytes ? left : uint32_t(sizeof bytes);
    if (file.read(bytes, part) != long(part) || memcmp(bytes, job_.image + job_.done, part) != 0) return Tended::Refused;
    job_.done += part;
  }
  if (job_.done == job_.size) job_.at = Chore::Swap;
  return Tended::Looked;
}

CareLog::Tended CareLog::tendSwap() {
  if (!stillSo()) return lookAgain();
  char from[32], to[32];
  nameOf(segments_[job_.segment].number, "new", from);
  nameOf(segments_[job_.segment].number, "log", to);
  int moved;
  {
    Flash::Paced paced(flash_);
    moved = lfs_rename(flash_.fs(), from, to);
  }
  if (moved == 0) {
    adopt();
    return Tended::Worked;
  }
  // It may have reached flash all the same. Until that's known, nothing may be added to the file.
  job_.doubt = true;
  std::lock_guard<std::mutex> burst(flashGate());
  if (flash_.remount()) settleDoubt();
  return Tended::Refused;
}

// Whether the image still holds all of the old file. Saves may have added to the newest one.
bool CareLog::stillSo() const { return segments_[job_.segment].saved == job_.saved; }

// Begins the same file again. While saves keep coming, as in a restore, it waits for a quieter time.
CareLog::Tended CareLog::lookAgain() {
  if (++job_.redone > 2) return Tended::Refused;
  heap_caps_free(job_.image);
  job_.image = nullptr;
  ++job_.segment;
  job_.at = Chore::Look;
  return Tended::Looked;
}

// Whether the new file took the old one's place: only that can have taken its name away. Needs flash to
// be ready. False if it still can't be told.
bool CareLog::settleDoubt() {
  char name[32];
  nameOf(segments_[job_.segment].number, "new", name);
  lfs_info info;
  const int is = lfs_stat(flash_.fs(), name, &info);
  if (is != 0 && is != LFS_ERR_NOENT) return false;
  job_.doubt = false;
  if (is == LFS_ERR_NOENT) adopt();
  else job_.end();
  return true;
}

// The image becomes the log's own copy of the file. Its records are the same ones in the same order.
void CareLog::adopt() {
  Segment& segment = segments_[job_.segment];
  uint32_t to = 0;
  for (uint32_t i = 0; i < segment.saved;) {
    const uint8_t* was = segment.bytes + i;
    i += uint32_t(Record::size(was));
    if (Record(was).kind() == kindSegment) continue;
    while (Record(job_.image + to).kind() == kindSegment) to += uint32_t(Record::size(job_.image + to));
    Slot* slot = const_cast<Slot*>(find(Record(was).id()));
    if (slot && slot->record == was) slot->record = job_.image + to;
    to += uint32_t(Record::size(job_.image + to));
  }
  heap_caps_free(segment.bytes);
  segment.bytes = job_.image;
  segment.saved = segment.staged = job_.size;
  job_.image = nullptr;
  if (leftover_ == segment.number) leftover_ = 0;
  used_ = blocks() * blockBytes;
  job_.at = Chore::Look;
}

}  // namespace clover
