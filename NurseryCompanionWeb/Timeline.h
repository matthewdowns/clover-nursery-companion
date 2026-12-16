#pragma once

#include <stddef.h>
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

struct CareEvent {
  uint32_t epoch;
  uint32_t id;
  uint32_t requestId;
  uint16_t quantity;
  EventKind kind;
  uint8_t subtype;
  uint8_t fullness;
  char notes[noteLimit + 1];
  // Older records zero-filled both bytes. The low bits of the first hold the stool colour and bits 6-7
  // who logged the entry: 0 unknown, 1 or 2 the profile's authors. Bit 7 of stoolDetails preserves the
  // ID when an entry is undone.
  uint8_t colorAndCaregiver;
  uint8_t stoolDetails;
  uint32_t createRequestId;
  uint32_t createEpoch;

  uint8_t stoolColor() const { return colorAndCaregiver & 0x0f; }
  uint8_t caregiver() const { return colorAndCaregiver >> 6; }
  uint8_t stoolTexture() const { return stoolDetails & 0x0f; }
  uint8_t seediness() const { return (stoolDetails >> 4) & 0x03; }
  bool removed() const { return stoolDetails & 0x80; }
};
constexpr size_t legacyCareEventSize = offsetof(CareEvent, createRequestId);
static_assert(legacyCareEventSize == 180 && sizeof(CareEvent) == 188, "Unexpected care event record layout.");
static_assert(offsetof(CareEvent, notes) + noteLimit == 177 && offsetof(CareEvent, stoolDetails) == 179,
              "Unexpected backup record layout.");

struct BottleSummary {
  uint32_t id;
  uint32_t epoch;
  uint16_t quantity;
  uint8_t subtype;
};

struct RecentCareEvent {
  uint32_t id;
  uint32_t epoch;
  uint16_t amount;
  EventKind kind;
  uint8_t subtype;
  uint8_t caregiver;
};

class Timeline {
 public:
  bool begin() {
    if (LittleFS.exists(restorePath())) LittleFS.remove(restorePath());
    if (!LittleFS.exists(path_)) {
      if (LittleFS.exists(legacy_)) {
        if (!migrateLegacy()) return false;
      } else {
        File file = LittleFS.open(path_, "w");
        if (!file) return false;
        file.close();
      }
    }
    File file = open();
    if (!file || !load(file)) return false;
    file.close();
    if (LittleFS.exists(legacy_)) LittleFS.remove(legacy_);
    return true;
  }

  uint32_t latest(EventKind kind) const { return latest_[static_cast<size_t>(kind)].epoch; }
  const CareEvent& latestRecord(EventKind kind) const { return latest_[static_cast<size_t>(kind)]; }
  const BottleSummary& latestBottle() const { return latestBottle_; }
  const std::array<RecentCareEvent, 3>& recentCare() const { return recentCare_; }
  size_t size() const { return count_; }
  static constexpr size_t capacity() { return capacity_; }
  static constexpr size_t evictionBatch() { return evictBatch_; }
  static constexpr const char* restorePath() { return "/care-restore.tmp"; }
  static bool eraseStored() {
    for (const char* file : {path_, legacy_, pending_, restorePath()}) {
      if (LittleFS.exists(file) && !LittleFS.remove(file)) return false;
    }
    return true;
  }
  File open() const { return LittleFS.open(path_, "r"); }

  bool emptyForRestore() const {
    if (count_) return false;
    File file = open();
    return file && file.size() == 0;
  }

  bool restoreEmpty(size_t records) {
    if (!emptyForRestore() || records > capacity_) return false;
    Timeline replacement;
    File staged = LittleFS.open(restorePath(), "r");
    if (!staged || staged.size() != records * sizeof(CareEvent) || !replacement.load(staged)) return false;
    staged.close();
    if (!LittleFS.rename(restorePath(), path_)) return false;
    *this = replacement;
    return true;
  }

  static bool read(File& file, CareEvent& event) {
    return file.read(reinterpret_cast<uint8_t*>(&event), sizeof(event)) == sizeof(event);
  }

  static bool readAt(File& file, size_t index, CareEvent& event) {
    return file.seek(index * sizeof(event)) && read(file, event);
  }

  SaveResult append(CareEvent& event) {
    File source = open();
    if (!source || source.size() / sizeof(CareEvent) < count_ || lastId_ == UINT32_MAX) {
      return SaveResult::Failed;
    }
    if (source.size() / sizeof(CareEvent) > count_) {
      Timeline recovered;
      if (!recovered.load(source) || recovered.lastId_ == UINT32_MAX) return SaveResult::Failed;
      *this = recovered;
    }
    event.createRequestId = event.requestId;
    event.createEpoch = event.epoch;
    if (event.createRequestId) {
      if (!source.seek(0)) return SaveResult::Failed;
      for (size_t index = 0; index < count_; ++index) {
        CareEvent saved{};
        if (!read(source, saved)) return SaveResult::Failed;
        if (index % 64 == 0) yield();
        if (saved.createRequestId != event.createRequestId || saved.createEpoch != event.createEpoch) continue;
        event.id = saved.id;
        if (saved.removed() || saved.kind != event.kind) return SaveResult::Conflict;
        if (saved.requestId != saved.createRequestId) return SaveResult::AlreadySaved;
        return memcmp(&event, &saved, sizeof(event)) == 0 ? SaveResult::AlreadySaved : SaveResult::Conflict;
      }
    }

    event.id = lastId_ + 1;
    const size_t keepFrom = count_ == capacity_ ? evictBatch_ : 0;
    if (keepFrom || source.size() != count_ * sizeof(CareEvent)) {
      CareEvent firstKept{};
      if (keepFrom && !readAt(source, keepFrom, firstKept)) return SaveResult::Failed;
      File target = LittleFS.open(pending_, "w");
      if (!target) return SaveResult::Failed;
      const bool saved = source.seek(keepFrom * sizeof(CareEvent)) && copy(source, target, count_ - keepFrom) &&
          write(target, event);
      target.close();
      source.close();
      const size_t newCount = count_ - keepFrom + 1;
      if (!saved || !check(pending_, newCount, event)) return SaveResult::Failed;
      const auto evicted = [&firstKept](uint32_t id) { return id && id < firstKept.id; };
      bool rebuildLatest = keepFrom && (evicted(latest_[0].id) || evicted(latest_[1].id) ||
          evicted(latestBottle_.id));
      if (keepFrom) {
        for (const auto& entry : recentCare_) rebuildLatest |= evicted(entry.id);
      }
      if (rebuildLatest) {
        Timeline compacted;
        File file = LittleFS.open(pending_, "r");
        if (!file || !compacted.load(file)) return SaveResult::Failed;
        file.close();
        if (!LittleFS.rename(pending_, path_)) return SaveResult::Failed;
        *this = compacted;
        return SaveResult::Saved;
      }
      if (!LittleFS.rename(pending_, path_)) return SaveResult::Failed;
      count_ = newCount;
    } else {
      source.close();
      File file = LittleFS.open(path_, "a");
      if (!file) return SaveResult::Failed;
      write(file, event);
      file.close();
      if (!check(path_, count_ + 1, event)) return SaveResult::Failed;
      ++count_;
    }
    markLatest(event);
    return SaveResult::Saved;
  }

  SaveResult update(CareEvent event, uint32_t revision, bool remove) {
    File source = open();
    if (!source || source.size() != count_ * sizeof(CareEvent)) return SaveResult::Failed;
    size_t start = 0, end = count_;
    CareEvent original{};
    while (start < end) {
      const size_t mid = start + (end - start) / 2;
      if (!readAt(source, mid, original)) return SaveResult::Failed;
      if (original.id < event.id) start = mid + 1;
      else end = mid;
    }
    if (start == count_) return SaveResult::Missing;
    if (!readAt(source, start, original)) return SaveResult::Failed;
    if (original.id != event.id) return SaveResult::Missing;
    if (remove) {
      CareEvent removed{};
      removed.id = original.id;
      removed.epoch = original.epoch;
      removed.kind = original.kind;
      removed.requestId = event.requestId;
      removed.stoolDetails = 0x80;
      event = removed;
    }
    event.createRequestId = original.createRequestId;
    event.createEpoch = original.createEpoch;
    // An edit keeps the person who logged the entry.
    if (!remove) event.colorAndCaregiver = (event.colorAndCaregiver & 0x3f) | (original.colorAndCaregiver & 0xc0);
    if (original.requestId == event.requestId) {
      return memcmp(&event, &original, sizeof(event)) == 0 ? SaveResult::AlreadySaved : SaveResult::Conflict;
    }
    if (original.removed()) return SaveResult::Missing;
    if (original.requestId != revision || original.kind != event.kind) return SaveResult::Conflict;

    File target = LittleFS.open(pending_, "w");
    if (!target) return SaveResult::Failed;
    const size_t remaining = count_ - start - 1;
    const bool saved = source.seek(0) && copy(source, target, start) && write(target, event) &&
        (!remaining || (source.seek((start + 1) * sizeof(CareEvent)) && copy(source, target, remaining)));
    target.close();
    source.close();
    if (!saved) return SaveResult::Failed;
    Timeline verified;
    File staged = LittleFS.open(pending_, "r");
    CareEvent checkEvent{};
    if (!staged || !verified.load(staged) || verified.count_ != count_ || !readAt(staged, start, checkEvent) ||
        memcmp(&event, &checkEvent, sizeof(event)) != 0) return SaveResult::Failed;
    staged.close();
    if (!LittleFS.rename(pending_, path_)) return SaveResult::Failed;
    *this = verified;
    return SaveResult::Saved;
  }

 private:
  static constexpr char path_[] = "/care-events.v3";
  static constexpr char legacy_[] = "/care-events.v2";
  static constexpr char pending_[] = "/care-events.tmp";
  static constexpr size_t capacity_ = 4096;
  static constexpr size_t evictBatch_ = 512;
  size_t count_ = 0;
  uint32_t lastId_ = 0;
  CareEvent latest_[2]{};
  BottleSummary latestBottle_{};
  std::array<RecentCareEvent, 3> recentCare_{};

  void markLatest(const CareEvent& event) {
    auto& latest = latest_[static_cast<size_t>(event.kind)];
    if (!event.removed()) {
      if (event.epoch >= latest.epoch) latest = event;
      if (event.kind == EventKind::Feed && (event.subtype == 2 || event.subtype == 3) &&
          event.epoch >= latestBottle_.epoch) {
        latestBottle_ = {event.id, event.epoch, event.quantity, event.subtype};
      }
      for (size_t index = 0; index < recentCare_.size(); ++index) {
        if (event.epoch < recentCare_[index].epoch) continue;
        for (size_t following = recentCare_.size() - 1; following > index; --following) {
          recentCare_[following] = recentCare_[following - 1];
        }
        const uint16_t amount = event.kind == EventKind::Feed ? event.quantity : event.fullness;
        recentCare_[index] = {event.id, event.epoch, amount, event.kind, event.subtype, event.caregiver()};
        break;
      }
    }
    lastId_ = event.id;
  }

  bool load(File& file) {
    const size_t count = file.size() / sizeof(CareEvent);
    if (count > capacity_) return false;
    for (size_t index = 0; index < count; ++index) {
      CareEvent event{};
      if (!read(file, event) || event.id <= lastId_ || event.epoch < minimumTimestamp ||
          event.epoch > maximumTimestamp || event.notes[noteLimit] != '\0' ||
          (event.kind != EventKind::Feed && event.kind != EventKind::Diaper)) return false;
      markLatest(event);
      if (index % 32 == 0) yield();
    }
    count_ = count;
    return true;
  }

  static bool write(File& file, const CareEvent& event) {
    return file.write(reinterpret_cast<const uint8_t*>(&event), sizeof(event)) == sizeof(event);
  }

  static bool readLegacy(File& file, CareEvent& event) {
    if (file.read(reinterpret_cast<uint8_t*>(&event), legacyCareEventSize) != legacyCareEventSize) return false;
    event.createRequestId = event.requestId;
    event.createEpoch = event.epoch;
    return true;
  }

  static bool migrateLegacy() {
    File source = LittleFS.open(legacy_, "r");
    if (!source) return false;
    const size_t count = source.size() / legacyCareEventSize;
    if (count > capacity_) return false;
    File target = LittleFS.open(pending_, "w");
    if (!target) return false;
    for (size_t i = 0; i < count; ++i) {
      CareEvent event{};
      if (!readLegacy(source, event) || !write(target, event)) return false;
      if (i % 64 == 0) yield();
    }
    target.close();
    File staged = LittleFS.open(pending_, "r");
    Timeline verified;
    if (!staged || staged.size() != count * sizeof(CareEvent) || !verified.load(staged) ||
        !staged.seek(0) || !source.seek(0)) return false;
    for (size_t i = 0; i < count; ++i) {
      CareEvent expected{}, actual{};
      if (!readLegacy(source, expected) || !read(staged, actual) ||
          memcmp(&expected, &actual, sizeof(expected)) != 0) return false;
      if (i % 64 == 0) yield();
    }
    staged.close();
    source.close();
    return LittleFS.rename(pending_, path_);
  }

  static bool check(const char* path, size_t count, const CareEvent& expected) {
    File file = LittleFS.open(path, "r");
    CareEvent saved{};
    return file && file.size() == count * sizeof(CareEvent) && readAt(file, count - 1, saved) &&
           memcmp(&saved, &expected, sizeof(saved)) == 0;
  }

  static bool copy(File& source, File& target, size_t records) {
    uint8_t buffer[720];
    for (size_t bytes = records * sizeof(CareEvent); bytes > 0;) {
      const size_t chunk = bytes < sizeof(buffer) ? bytes : sizeof(buffer);
      if (source.read(buffer, chunk) != chunk || target.write(buffer, chunk) != chunk) return false;
      bytes -= chunk;
      yield();
    }
    return true;
  }
};
