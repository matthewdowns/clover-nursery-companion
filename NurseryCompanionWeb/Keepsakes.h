#pragma once

#include <LittleFS.h>
#include <string.h>

// Small keepsakes kept as fixed-size records, oldest first. Each change copies the file to a
// staging file, checks it and renames it into place, so a power cut keeps the previous copy.
namespace Keepsakes {
constexpr char staged[] = "/keepsake.tmp";

// A heart one parent sends for an entry or memory the other made.
struct Heart {
  uint32_t id;      // Care entry or First ID
  uint32_t epoch;   // When the heart was sent
  uint32_t at;      // When the feed, change or First happened, for the note the other parent reads
  uint8_t kind;     // 0 feed, 1 diaper change, 2 First
  uint8_t from;     // 1 or 2
};
constexpr size_t heartLimit = 1024;
constexpr char heartPath[] = "/hearts.v1";

// One line about the day from each parent.
constexpr size_t lineLimit = 140;
struct Line {
  uint32_t day;     // Local YYYYMMDD
  uint32_t epoch;   // When it was last written
  uint8_t author;   // 1 or 2
  char text[lineLimit + 1];
};
constexpr size_t linesLimit = 800;
constexpr char linePath[] = "/lines.v1";

struct Growth {
  uint32_t id;
  uint32_t day;      // Local YYYYMMDD
  uint16_t grams;    // 0 when not measured
  uint16_t lengthMm;
  uint16_t headMm;
  uint8_t author;
};
constexpr size_t growthLimit = 200;
constexpr char growthPath[] = "/growth.v1";

template <typename T>
bool readRecord(File& file, T& record) {
  return file.read(reinterpret_cast<uint8_t*>(&record), sizeof(record)) == sizeof(record);
}

template <typename T>
bool count(const char* path, size_t& records) {
  records = 0;
  if (!LittleFS.exists(path)) return true;
  File file = LittleFS.open(path, "r");
  if (!file || file.size() % sizeof(T)) return false;
  records = file.size() / sizeof(T);
  return true;
}

// Call visit(record) for each record, oldest first. Stops early when visit returns false.
template <typename T, typename Visit>
bool each(const char* path, Visit visit) {
  size_t records;
  if (!count<T>(path, records)) return false;
  if (!records) return true;
  File file = LittleFS.open(path, "r");
  for (size_t i = 0; i < records; ++i) {
    T record{};
    if (!readRecord(file, record)) return false;
    if (i % 16 == 0) yield();
    if (!visit(record)) break;
  }
  return true;
}

// Replace every record that matches, or add one. With remove set, matching records are dropped.
// When the file is full, the oldest record makes room.
template <typename T, typename Match>
bool put(const char* path, size_t limit, const T& record, Match matches, bool remove) {
  size_t records;
  if (!count<T>(path, records)) return false;
  size_t kept = 0;
  {
    File source = records ? LittleFS.open(path, "r") : File{};
    File target = LittleFS.open(staged, "w");
    if (!target || (records && !source)) return false;
    size_t matched = 0;
    for (size_t i = 0; i < records; ++i) {
      T row{};
      if (!readRecord(source, row)) return false;
      if (matches(row)) ++matched;
    }
    // A new record in a full file drops the oldest unmatched one.
    size_t drop = !remove && !matched && records >= limit ? records - limit + 1 : 0;
    if (records && !source.seek(0)) return false;
    for (size_t i = 0; i < records; ++i) {
      T row{};
      if (!readRecord(source, row)) return false;
      if (i % 16 == 0) yield();
      if (matches(row) || (drop && !matches(row) && drop--)) continue;
      if (target.write(reinterpret_cast<const uint8_t*>(&row), sizeof(row)) != sizeof(row)) return false;
      ++kept;
    }
    if (!remove) {
      if (target.write(reinterpret_cast<const uint8_t*>(&record), sizeof(record)) != sizeof(record)) return false;
      ++kept;
    }
  }
  File check = LittleFS.open(staged, "r");
  if (!check || check.size() != kept * sizeof(T)) return false;
  if (!remove) {
    T last{};
    if (!check.seek((kept - 1) * sizeof(T)) || !readRecord(check, last) || memcmp(&last, &record, sizeof(T))) return false;
  }
  check.close();
  if (!kept) return LittleFS.remove(staged) && (!LittleFS.exists(path) || LittleFS.remove(path));
  return LittleFS.rename(staged, path);
}

inline bool erase() {
  for (const char* name : {staged, heartPath, linePath, growthPath, "/signature-1.v1", "/signature-2.v1"}) {
    if (LittleFS.exists(name) && !LittleFS.remove(name)) return false;
  }
  return true;
}
}  // namespace Keepsakes
