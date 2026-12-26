#pragma once

#include <stddef.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <array>
#include <LittleFS.h>

constexpr uint32_t minimumTimestamp = 1704067200;  // 2024-01-01 UTC
constexpr uint32_t maximumTimestamp = 4102444799;  // 2099-12-31 UTC
constexpr size_t noteLimit = 160;
constexpr uint8_t stoolColorLimit = 8;
constexpr uint8_t stoolTextureLimit = 6;
constexpr uint8_t seedinessLimit = 3;
constexpr uint8_t caregiverLimit = 2;

enum class EventKind : uint8_t { Feed, Diaper };
enum class SaveResult { Saved, AlreadySaved, Conflict, Missing, Failed };

// A bottle's quantity is bottleMlBase plus tenths of a milliliter. Up to bottleOunceLimit it is tenths of a
// US fluid ounce, as earlier versions saved it. Those entries stay as they are.
constexpr uint16_t bottleOunceLimit = 999, bottleMlBase = 10000, bottleMlLimit = bottleMlBase + 9990;

inline bool validBottle(uint32_t quantity) {
  return quantity <= bottleOunceLimit || (quantity > bottleMlBase && quantity <= bottleMlLimit);
}

inline unsigned bottleTenthsOfMl(uint16_t quantity) {
  return quantity > bottleMlBase ? quantity - bottleMlBase : (quantity * 295735UL + 5000) / 10000;
}

// A care entry as stored. Its note, if any, is in the segment's notes file.
struct CareRecord {
  uint32_t epoch;
  uint32_t id;
  uint32_t requestId;
  uint32_t createRequestId;
  uint32_t createEpoch;
  uint32_t noteAt;  // Offset in the segment's notes file. Backups store 0.
  uint16_t quantity;  // Whole minutes at the breast. For a bottle, see bottleTenthsOfMl.
  EventKind kind;
  uint8_t subtype;
  // A diaper's fullness, or the side of a breastfeed: 1 left, 2 right, 3 both. Zero is not recorded.
  uint8_t fullness;
  // The low bits hold the stool colour and bits 6-7 who logged the entry: 0 unknown or a guest, 1 or 2
  // the profile's authors. Bit 7 of stoolDetails preserves the ID when an entry is undone.
  uint8_t colorAndCaregiver;
  uint8_t stoolDetails;
  uint8_t noteLength;

  uint8_t side() const { return kind == EventKind::Feed && subtype == 1 ? fullness : 0; }
  uint8_t stoolColor() const { return colorAndCaregiver & 0x0f; }
  uint8_t caregiver() const { return colorAndCaregiver >> 6; }
  uint8_t stoolTexture() const { return stoolDetails & 0x0f; }
  uint8_t seediness() const { return (stoolDetails >> 4) & 0x03; }
  bool removed() const { return stoolDetails & 0x80; }
  // The later entry wins a tie, so the answer does not depend on reading order.
  bool newerThan(uint32_t otherEpoch, uint32_t otherId) const {
    return epoch > otherEpoch || (epoch == otherEpoch && id > otherId);
  }
};
static_assert(sizeof(CareRecord) == 32, "The care log and backups store CareRecord byte for byte.");

// A record with its note, as requests, exports and pages use it.
struct CareEvent : CareRecord {
  char notes[noteLimit + 1];
};

struct BottleSummary {
  uint32_t id;
  uint32_t epoch;
  uint16_t quantity;
  uint8_t subtype;
};

// The newest breastfeed, so the next one can start on the other side.
struct NursingSummary {
  uint32_t id;
  uint32_t epoch;
  uint8_t side;
};

struct RecentCareEvent {
  uint32_t id;
  uint32_t epoch;
  uint16_t amount;
  EventKind kind;
  uint8_t subtype;
  uint8_t caregiver;
};

// The care log is a run of segment files of 1,024 records each, oldest first, with a notes file
// beside each. A new entry appends to the last segment, and making room removes the oldest
// segment, so the log is never copied. An edit rewrites its one record in place. LittleFS
// commits a file change whole when the file closes, so a power cut keeps the previous record.
class Timeline {
 public:
  static constexpr size_t segmentRecords = 1024;
  static constexpr size_t segmentLimit = 24;
  // Records and notes together, replaced notes included, stay under this many bytes.
  static constexpr size_t byteBudget = 1000000;

  class Reader;

  bool begin() {
    reset();
    if (LittleFS.exists(restoreMark_) && !eraseStored()) return false;
    uint32_t events[segmentLimit + 1], notes[segmentLimit + 4];
    size_t eventCount = 0, noteCount = 0;
    {
      Dir dir = LittleFS.openDir("/");
      while (dir.next()) {
        uint32_t number;
        char type;
        if (!parseName(dir.fileName().c_str(), number, type)) continue;
        if (type == 'e') {
          if (eventCount == segmentLimit + 1) return false;
          events[eventCount++] = number;
        } else if (noteCount < segmentLimit + 4) {
          notes[noteCount++] = number;
        }
      }
    }
    sort(events, eventCount);
    for (size_t i = 1; i < eventCount; ++i) {
      if (events[i] != events[i - 1] + 1) return false;
    }
    // A power cut while making room can leave one segment too many or a notes file on its own.
    if (eventCount > segmentLimit) {
      if (!removeSegment(events[0])) return false;
      for (size_t i = 1; i < eventCount; ++i) events[i - 1] = events[i];
      --eventCount;
    }
    for (size_t i = 0; i < noteCount; ++i) {
      if (eventCount && notes[i] >= events[0] && notes[i] <= events[eventCount - 1]) continue;
      char path[pathSize];
      if (!LittleFS.remove(name(path, notes[i], 'n'))) return false;
    }
    for (size_t i = 0; i < eventCount; ++i) {
      segments_[i] = Segment{};
      segments_[i].number = events[i];
      segmentCount_ = i + 1;
      if (!load(segments_[i], i + 1 == eventCount)) return false;
    }
    nextNumber_ = eventCount ? events[eventCount - 1] + 1 : 1;
    return true;
  }

  uint32_t latest(EventKind kind) const { return latest_[static_cast<size_t>(kind)].epoch; }
  const CareRecord& latestRecord(EventKind kind) const { return latest_[static_cast<size_t>(kind)]; }
  const BottleSummary& latestBottle() const { return latestBottle_; }
  const NursingSummary& latestNursing() const { return latestNursing_; }
  const std::array<RecentCareEvent, 3>& recentCare() const { return recentCare_; }
  size_t size() const { return count_; }
  static constexpr size_t capacity() { return segmentRecords * segmentLimit; }
  static constexpr size_t evictionBatch() { return segmentRecords; }
  // Bytes in a backup between its header and checksum: each record, then its note.
  size_t backupBytes() const {
    size_t bytes = count_ * sizeof(CareRecord);
    for (size_t i = 0; i < segmentCount_; ++i) bytes += segments_[i].liveNotes;
    return bytes;
  }

  // Removes every care file: segments, notes and any unfinished restore.
  static bool eraseStored() {
    for (;;) {
      char found[8][32];
      size_t count = 0;
      {
        Dir dir = LittleFS.openDir("/");
        while (count < 8 && dir.next()) {
          const auto fileName = dir.fileName();
          const char* file = fileName.c_str();
          if (*file == '/') ++file;
          if (strncmp(file, "care", 4) != 0 || strlen(file) >= sizeof(found[0]) - 1) continue;
          found[count][0] = '/';
          strcpy(found[count] + 1, file);
          ++count;
        }
      }
      if (!count) return true;
      for (size_t i = 0; i < count; ++i) {
        if (!LittleFS.remove(found[i])) return false;
      }
    }
  }

  bool emptyForRestore() const { return count_ == 0 && !restoring_; }
  bool restoring() const { return restoring_; }

  // A restore writes the backup straight into segments as it arrives, so it needs no second
  // copy. A marker file makes the next start discard a restore that did not finish.
  bool beginRestore() {
    if (!emptyForRestore() || !eraseStored()) return false;
    File mark = LittleFS.open(restoreMark_, "w");
    if (!mark) return false;
    mark.close();
    reset();
    restoring_ = true;
    return true;
  }

  bool restoreBytes(const uint8_t* data, size_t length) {
    while (restoring_ && length) {
      if (restoreFilled_ < sizeof(CareRecord)) {
        const size_t want = sizeof(CareRecord) - restoreFilled_;
        const size_t take = length < want ? length : want;
        memcpy(reinterpret_cast<uint8_t*>(&restoreRecord_) + restoreFilled_, data, take);
        restoreFilled_ += take;
        data += take;
        length -= take;
        if (restoreFilled_ == sizeof(CareRecord) && !restoreRecord()) return stopRestore();
      } else {
        const size_t take = length < restoreNoteLeft_ ? length : restoreNoteLeft_;
        if (memchr(data, 0, take) || restoreNotes_.write(data, take) != take) return stopRestore();
        restoreNotesSize_ += take;
        restoreNoteLeft_ -= take;
        data += take;
        length -= take;
      }
      if (restoreFilled_ == sizeof(CareRecord) && !restoreNoteLeft_) restoreFilled_ = 0;
    }
    return restoring_;
  }

  // Checks the restore is whole, then opens it like any stored log.
  bool finishRestore(size_t records) {
    const bool whole = restoring_ && restoreCount_ == records && restoreFilled_ == 0;
    restoreEvents_.close();
    restoreNotes_.close();
    restoring_ = false;
    if (whole && LittleFS.remove(restoreMark_) && begin()) return true;
    abortRestore();
    return false;
  }

  // Discards a restore in progress or one that failed. The log was empty before it began.
  void abortRestore() {
    restoreEvents_.close();
    restoreNotes_.close();
    restoring_ = false;
    eraseStored();
    begin();
  }

  SaveResult append(CareEvent& event) {
    if (lastId_ == UINT32_MAX || restoring_) return SaveResult::Failed;
    prepare(event);
    event.createRequestId = event.requestId;
    event.createEpoch = event.epoch;
    if (event.createRequestId) {
      // A retry carries its entry time, so only segments whose range covers it can hold the first save.
      Reader reader(*this);
      CareEvent saved{};
      for (size_t s = 0; s < segmentCount_; ++s) {
        const Segment& segment = segments_[s];
        if (event.createEpoch < segment.minCreate || event.createEpoch > segment.maxCreate) continue;
        for (size_t slot = 0; slot < segment.count; ++slot) {
          if (!reader.at(s * segmentRecords + slot, saved)) return SaveResult::Failed;
          if (saved.createRequestId != event.createRequestId || saved.createEpoch != event.createEpoch) continue;
          event.id = saved.id;
          if (saved.removed() || saved.kind != event.kind) return SaveResult::Conflict;
          if (saved.requestId != saved.createRequestId) return SaveResult::AlreadySaved;
          if (!reader.note(saved)) return SaveResult::Failed;
          return same(event, saved) ? SaveResult::AlreadySaved : SaveResult::Conflict;
        }
      }
    }

    event.id = lastId_ + 1;
    const bool fresh = !segmentCount_ || segments_[segmentCount_ - 1].count == segmentRecords;
    bool evicted = false;
    while (segmentCount_ > (fresh ? 0 : 1) &&
           ((fresh && segmentCount_ == segmentLimit) || stored_ + sizeof(CareRecord) + event.noteLength > byteBudget)) {
      if (!evictOldest()) return SaveResult::Failed;
      evicted = true;
    }
    if (evicted) rebuild();
    if (fresh) {
      Segment& added = segments_[segmentCount_++];
      added = Segment{};
      added.number = nextNumber_++;
    }
    Segment& segment = segments_[segmentCount_ - 1];
    if (!trim(segment) || !writeNote(segment, event)) return SaveResult::Failed;
    char path[pathSize];
    File file = LittleFS.open(name(path, segment.number, 'e'), "a");
    if (!file) return SaveResult::Failed;
    const bool written = write(file, event);
    file.close();
    if (!written || !check(segment, segment.count, event)) return SaveResult::Failed;
    if (!segment.count) segment.firstId = event.id;
    ++segment.count;
    ++count_;
    stored_ += sizeof(CareRecord);
    segment.liveNotes += event.noteLength;
    if (event.createRequestId) {
      if (event.createEpoch < segment.minCreate) segment.minCreate = event.createEpoch;
      if (event.createEpoch > segment.maxCreate) segment.maxCreate = event.createEpoch;
    }
    lastId_ = event.id;
    consider(event);
    return SaveResult::Saved;
  }

  SaveResult update(CareEvent event, uint32_t revision, bool remove) {
    if (restoring_) return SaveResult::Failed;
    Reader reader(*this);
    size_t index;
    CareEvent original{};
    if (!find(reader, event.id, index, original)) return SaveResult::Failed;
    if (index == SIZE_MAX) return SaveResult::Missing;
    if (!reader.note(original)) return SaveResult::Failed;
    if (remove) {
      CareEvent removed{};
      removed.id = original.id;
      removed.epoch = original.epoch;
      removed.kind = original.kind;
      removed.requestId = event.requestId;
      removed.stoolDetails = 0x80;
      event = removed;
    }
    prepare(event);
    event.createRequestId = original.createRequestId;
    event.createEpoch = original.createEpoch;
    // An edit keeps the person who logged the entry.
    if (!remove) event.colorAndCaregiver = (event.colorAndCaregiver & 0x3f) | (original.colorAndCaregiver & 0xc0);
    if (original.requestId == event.requestId) {
      return same(event, original) ? SaveResult::AlreadySaved : SaveResult::Conflict;
    }
    if (original.removed()) return SaveResult::Missing;
    if (original.requestId != revision || original.kind != event.kind) return SaveResult::Conflict;

    reader.close();  // Write through one handle only.
    Segment& segment = segments_[index / segmentRecords];
    const size_t slot = index % segmentRecords;
    if (event.noteLength && event.noteLength == original.noteLength && strcmp(event.notes, original.notes) == 0) {
      event.noteAt = original.noteAt;
    } else if (!writeNote(segment, event)) {
      return SaveResult::Failed;
    }
    char path[pathSize];
    File file = LittleFS.open(name(path, segment.number, 'e'), "r+");
    if (!file) return SaveResult::Failed;
    const bool written = file.seek(slot * sizeof(CareRecord)) && write(file, event);
    file.close();
    if (!written || !check(segment, slot, event)) return SaveResult::Failed;
    segment.liveNotes = segment.liveNotes + event.noteLength - original.noteLength;
    if (mentioned(original.id)) rebuild();
    else consider(event);
    return SaveResult::Saved;
  }

  // Reads entries by position, oldest first, eight records at a time. Notes are read only when asked for.
  class Reader {
   public:
    explicit Reader(const Timeline& timeline) : timeline_(timeline) {}
    bool next(CareEvent& event, bool withNote = false) { return at(next_++, event, withNote); }
    bool at(size_t index, CareEvent& event, bool withNote = false) {
      if (index >= timeline_.count_) return false;
      const size_t segment = index / segmentRecords, slot = index % segmentRecords;
      if (segment != segment_) {
        events_.close();
        notes_.close();
        char path[pathSize];
        events_ = LittleFS.open(name(path, timeline_.segments_[segment].number, 'e'), "r");
        segment_ = segment;
        buffered_ = 0;
        if (!events_) return false;
      }
      if (slot < start_ || slot >= start_ + buffered_) {
        start_ = slot - slot % bufferRecords;
        const size_t left = timeline_.segments_[segment].count - start_;
        buffered_ = left < bufferRecords ? left : bufferRecords;
        const size_t bytes = buffered_ * sizeof(CareRecord);
        if (!events_.seek(start_ * sizeof(CareRecord)) ||
            static_cast<size_t>(events_.read(reinterpret_cast<uint8_t*>(buffer_), bytes)) != bytes) {
          buffered_ = 0;
          return false;
        }
      }
      static_cast<CareRecord&>(event) = buffer_[slot - start_];
      event.notes[0] = '\0';
      return !withNote || note(event);
    }
    void close() {
      events_.close();
      notes_.close();
      segment_ = SIZE_MAX;
      buffered_ = 0;
    }
    // Fills in the note of the entry this reader read last.
    bool note(CareEvent& event) {
      event.notes[event.noteLength] = '\0';
      if (!event.noteLength) return true;
      if (!notes_) {
        char path[pathSize];
        notes_ = LittleFS.open(name(path, timeline_.segments_[segment_].number, 'n'), "r");
        if (!notes_) return false;
      }
      return notes_.seek(event.noteAt) &&
          notes_.read(reinterpret_cast<uint8_t*>(event.notes), event.noteLength) == event.noteLength &&
          strlen(event.notes) == event.noteLength;
    }

   private:
    static constexpr size_t bufferRecords = 8;
    const Timeline& timeline_;
    size_t next_ = 0, segment_ = SIZE_MAX, start_ = 0, buffered_ = 0;
    File events_, notes_;
    CareRecord buffer_[bufferRecords];
  };

 private:
  struct Segment {
    uint32_t number;
    uint32_t firstId;
    // Entry times of records with a request ID, to skip segments when checking for a retry.
    uint32_t minCreate = UINT32_MAX;
    uint32_t maxCreate = 0;
    uint32_t notesSize = 0;  // Bytes in the notes file, replaced notes included
    uint32_t liveNotes = 0;  // Bytes of notes that records still use
    uint16_t count = 0;
  };

  static constexpr char restoreMark_[] = "/care-restore.run";
  static constexpr size_t pathSize = 24;

  Segment segments_[segmentLimit]{};
  size_t segmentCount_ = 0;
  uint32_t nextNumber_ = 1;
  size_t count_ = 0;
  size_t stored_ = 0;
  uint32_t lastId_ = 0;
  CareRecord latest_[2]{};
  BottleSummary latestBottle_{};
  NursingSummary latestNursing_{};
  std::array<RecentCareEvent, 3> recentCare_{};

  bool restoring_ = false;
  CareRecord restoreRecord_{};
  size_t restoreFilled_ = 0, restoreNoteLeft_ = 0, restoreCount_ = 0, restoreNotesSize_ = 0;
  uint32_t restoreLastId_ = 0;
  File restoreEvents_, restoreNotes_;

  void reset() {
    segmentCount_ = count_ = stored_ = 0;
    nextNumber_ = 1;
    lastId_ = 0;
    latest_[0] = latest_[1] = CareRecord{};
    latestBottle_ = BottleSummary{};
    latestNursing_ = NursingSummary{};
    recentCare_ = {};
    restoring_ = false;
    restoreFilled_ = restoreNoteLeft_ = restoreCount_ = restoreNotesSize_ = 0;
    restoreLastId_ = 0;
  }

  static const char* name(char (&path)[pathSize], uint32_t number, char type) {
    snprintf(path, sizeof(path), "/care-%lu.%c", static_cast<unsigned long>(number), type);
    return path;
  }

  static bool parseName(const char* file, uint32_t& number, char& type) {
    if (*file == '/') ++file;
    if (strncmp(file, "care-", 5) != 0 || file[5] < '0' || file[5] > '9') return false;
    char* end;
    const unsigned long parsed = strtoul(file + 5, &end, 10);
    if (end[0] != '.' || (end[1] != 'e' && end[1] != 'n') || end[2] || parsed > UINT32_MAX) return false;
    number = static_cast<uint32_t>(parsed);
    type = end[1];
    return true;
  }

  static void sort(uint32_t* numbers, size_t count) {
    for (size_t i = 1; i < count; ++i) {
      for (size_t j = i; j > 0 && numbers[j - 1] > numbers[j]; --j) {
        const uint32_t swap = numbers[j];
        numbers[j] = numbers[j - 1];
        numbers[j - 1] = swap;
      }
    }
  }

  static bool removeSegment(uint32_t number) {
    char path[pathSize];
    if (!LittleFS.remove(name(path, number, 'e'))) return false;
    // A notes file left by a power cut here is removed at the next start.
    name(path, number, 'n');
    return !LittleFS.exists(path) || LittleFS.remove(path);
  }

  static bool valid(const CareRecord& record, uint32_t lastId, size_t notesSize) {
    return record.id > lastId && record.epoch >= minimumTimestamp && record.epoch <= maximumTimestamp &&
        (record.kind == EventKind::Feed || record.kind == EventKind::Diaper) && record.noteLength <= noteLimit &&
        (!record.removed() || !record.noteLength) &&
        (!record.noteLength || (record.noteAt <= notesSize && record.noteLength <= notesSize - record.noteAt));
  }

  bool load(Segment& segment, bool last) {
    char path[pathSize];
    File notes = LittleFS.open(name(path, segment.number, 'n'), "r");
    segment.notesSize = notes ? notes.size() : 0;
    notes.close();
    File file = LittleFS.open(name(path, segment.number, 'e'), "r");
    if (!file) return false;
    // A write cut short can leave part of a record at the end of the last segment. Ignore it.
    const size_t records = file.size() / sizeof(CareRecord);
    if (records > segmentRecords || (!last && file.size() != segmentRecords * sizeof(CareRecord))) return false;
    CareRecord buffer[8];
    for (size_t slot = 0; slot < records; slot += 8) {
      const size_t batch = records - slot < 8 ? records - slot : 8;
      const size_t bytes = batch * sizeof(CareRecord);
      if (static_cast<size_t>(file.read(reinterpret_cast<uint8_t*>(buffer), bytes)) != bytes) return false;
      for (size_t i = 0; i < batch; ++i) {
        const CareRecord& record = buffer[i];
        if (!valid(record, lastId_, segment.notesSize)) return false;
        if (!slot && !i) segment.firstId = record.id;
        if (record.createRequestId) {
          if (record.createEpoch < segment.minCreate) segment.minCreate = record.createEpoch;
          if (record.createEpoch > segment.maxCreate) segment.maxCreate = record.createEpoch;
        }
        segment.liveNotes += record.noteLength;
        lastId_ = record.id;
        consider(record);
      }
      if (slot % 64 == 0) yield();
    }
    segment.count = static_cast<uint16_t>(records);
    count_ += records;
    stored_ += records * sizeof(CareRecord) + segment.notesSize;
    return true;
  }

  // Drops a part-written record from the end of the last segment before appending after it.
  bool trim(const Segment& segment) {
    char path[pathSize], spare[pathSize];
    File file = LittleFS.open(name(path, segment.number, 'e'), "r");
    if (!file || file.size() == segment.count * sizeof(CareRecord)) return true;
    snprintf(spare, sizeof(spare), "/care-%lu.t", static_cast<unsigned long>(segment.number));
    File target = LittleFS.open(spare, "w");
    uint8_t buffer[256];
    bool copied = static_cast<bool>(target);
    for (size_t left = segment.count * sizeof(CareRecord); copied && left;) {
      const size_t chunk = left < sizeof(buffer) ? left : sizeof(buffer);
      copied = static_cast<size_t>(file.read(buffer, chunk)) == chunk && target.write(buffer, chunk) == chunk;
      left -= chunk;
    }
    target.close();
    file.close();
    return copied && LittleFS.rename(spare, path);
  }

  // Notes are only appended. Bytes from a replaced note or a failed save are never reused.
  bool writeNote(Segment& segment, CareEvent& event) {
    event.noteAt = 0;
    if (!event.noteLength) return true;
    char path[pathSize];
    File file = LittleFS.open(name(path, segment.number, 'n'), "a");
    if (!file) return false;
    event.noteAt = file.size();
    const bool written = file.write(reinterpret_cast<const uint8_t*>(event.notes), event.noteLength) == event.noteLength;
    const size_t size = file.size();
    file.close();
    stored_ += size - segment.notesSize;
    segment.notesSize = size;
    return written && event.noteAt + event.noteLength == size;
  }

  bool evictOldest() {
    const Segment oldest = segments_[0];
    if (!removeSegment(oldest.number)) return false;
    for (size_t i = 1; i < segmentCount_; ++i) segments_[i - 1] = segments_[i];
    --segmentCount_;
    count_ -= oldest.count;
    stored_ -= oldest.count * sizeof(CareRecord) + oldest.notesSize;
    return true;
  }

  bool find(Reader& reader, uint32_t id, size_t& index, CareEvent& found) const {
    index = SIZE_MAX;
    size_t segment = segmentCount_;
    while (segment > 0 && (!segments_[segment - 1].count || segments_[segment - 1].firstId > id)) --segment;
    if (!segment || !id) return true;
    --segment;
    size_t start = 0, end = segments_[segment].count;
    while (start < end) {
      const size_t mid = start + (end - start) / 2;
      if (!reader.at(segment * segmentRecords + mid, found)) return false;
      if (found.id < id) start = mid + 1;
      else end = mid;
    }
    if (start == segments_[segment].count) return true;
    if (!reader.at(segment * segmentRecords + start, found)) return false;
    if (found.id == id) index = segment * segmentRecords + start;
    return true;
  }

  bool restoreRecord() {
    CareRecord& record = restoreRecord_;
    if (restoreCount_ == capacity() || !valid(record, restoreLastId_, SIZE_MAX)) return false;
    if (restoreCount_ % segmentRecords == 0) {
      restoreEvents_.close();
      restoreNotes_.close();
      char path[pathSize];
      const auto number = static_cast<uint32_t>(restoreCount_ / segmentRecords + 1);
      restoreEvents_ = LittleFS.open(name(path, number, 'e'), "w");
      restoreNotes_ = LittleFS.open(name(path, number, 'n'), "w");
      restoreNotesSize_ = 0;
      if (!restoreEvents_ || !restoreNotes_) return false;
    }
    record.noteAt = restoreNotesSize_;
    restoreNoteLeft_ = record.noteLength;
    restoreLastId_ = record.id;
    ++restoreCount_;
    return write(restoreEvents_, record);
  }

  bool stopRestore() {
    abortRestore();
    return false;
  }

  static void prepare(CareEvent& event) {
    event.notes[noteLimit] = '\0';
    event.noteLength = static_cast<uint8_t>(strlen(event.notes));
    event.noteAt = 0;
  }

  // Two entries match when everything but where the note is kept matches.
  static bool same(const CareEvent& a, const CareEvent& b) {
    CareRecord left = a, right = b;
    left.noteAt = right.noteAt = 0;
    return memcmp(&left, &right, sizeof(left)) == 0 && strcmp(a.notes, b.notes) == 0;
  }

  bool mentioned(uint32_t id) const {
    if (latest_[0].id == id || latest_[1].id == id || latestBottle_.id == id || latestNursing_.id == id) return true;
    for (const auto& entry : recentCare_) {
      if (entry.id == id) return true;
    }
    return false;
  }

  void rebuild() {
    latest_[0] = latest_[1] = CareRecord{};
    latestBottle_ = BottleSummary{};
    latestNursing_ = NursingSummary{};
    recentCare_ = {};
    Reader reader(*this);
    CareEvent event{};
    for (size_t index = 0; index < count_ && reader.next(event); ++index) {
      consider(event);
      if (index % 64 == 0) yield();
    }
  }

  void consider(const CareRecord& event) {
    if (event.removed()) return;
    auto& latest = latest_[static_cast<size_t>(event.kind)];
    if (event.newerThan(latest.epoch, latest.id)) latest = event;
    if (event.kind == EventKind::Feed && (event.subtype == 2 || event.subtype == 3) &&
        event.newerThan(latestBottle_.epoch, latestBottle_.id)) {
      latestBottle_ = {event.id, event.epoch, event.quantity, event.subtype};
    }
    if (event.kind == EventKind::Feed && event.subtype == 1 && event.newerThan(latestNursing_.epoch, latestNursing_.id)) {
      latestNursing_ = {event.id, event.epoch, event.side()};
    }
    for (size_t index = 0; index < recentCare_.size(); ++index) {
      if (!event.newerThan(recentCare_[index].epoch, recentCare_[index].id)) continue;
      for (size_t following = recentCare_.size() - 1; following > index; --following) {
        recentCare_[following] = recentCare_[following - 1];
      }
      const uint16_t amount = event.kind == EventKind::Feed ? event.quantity : event.fullness;
      recentCare_[index] = {event.id, event.epoch, amount, event.kind, event.subtype, event.caregiver()};
      break;
    }
  }

  static bool write(File& file, const CareRecord& record) {
    return file.write(reinterpret_cast<const uint8_t*>(&record), sizeof(record)) == sizeof(record);
  }

  static bool check(const Segment& segment, size_t slot, const CareRecord& expected) {
    char path[pathSize];
    File file = LittleFS.open(name(path, segment.number, 'e'), "r");
    CareRecord saved{};
    return file && file.size() >= (slot + 1) * sizeof(CareRecord) && file.seek(slot * sizeof(CareRecord)) &&
        file.read(reinterpret_cast<uint8_t*>(&saved), sizeof(saved)) == sizeof(saved) &&
        memcmp(&saved, &expected, sizeof(saved)) == 0;
  }
};
