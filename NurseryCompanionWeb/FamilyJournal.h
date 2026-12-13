#pragma once

#include <LittleFS.h>
#include <string.h>

constexpr size_t familyTextLimit = 240;
constexpr size_t firstsLimit = 256;
constexpr char legacyHandoffPath[] = "/handoff.v1";
constexpr char firstsPath[] = "/firsts.v1";
constexpr char firstsStaged[] = "/firsts.tmp";

struct First {
  uint32_t id;
  uint32_t epoch;
  uint8_t author;
  char text[familyTextLimit + 1];
};

enum class FirstSave { Saved, Repeated, Conflict, Full, Failed };

inline bool readFirst(File& file, First& memory) {
  return file.read(reinterpret_cast<uint8_t*>(&memory), sizeof(memory)) == sizeof(memory) &&
      memory.text[familyTextLimit] == '\0';
}

inline bool countFirsts(File& file, size_t& count) {
  if (!LittleFS.exists(firstsPath)) { count = 0; return true; }
  file = LittleFS.open(firstsPath, "r");
  if (!file || file.size() % sizeof(First)) return false;
  count = file.size() / sizeof(First);
  return count <= firstsLimit;
}

inline FirstSave appendFirst(const First& memory) {
  size_t count;
  File source;
  if (!countFirsts(source, count)) return FirstSave::Failed;
  First row{};
  for (size_t index = 0; index < count; ++index) {
    if (!readFirst(source, row)) return FirstSave::Failed;
    if (row.id == memory.id) {
      return row.epoch == memory.epoch && row.author == memory.author && strcmp(row.text, memory.text) == 0 ?
        FirstSave::Repeated : FirstSave::Conflict;
    }
    if (index % 16 == 0) yield();
  }
  if (count == firstsLimit) return FirstSave::Full;
  if (source && !source.seek(0)) return FirstSave::Failed;
  File target = LittleFS.open(firstsStaged, "w");
  if (!target) return FirstSave::Failed;
  bool written = true;
  for (size_t index = 0; index < count && written; ++index) {
    written = readFirst(source, row) && target.write(reinterpret_cast<const uint8_t*>(&row), sizeof(row)) == sizeof(row);
    if (index % 16 == 0) yield();
  }
  source.close();
  written = written && target.write(reinterpret_cast<const uint8_t*>(&memory), sizeof(memory)) == sizeof(memory);
  target.close();
  File verify = LittleFS.open(firstsStaged, "r");
  if (!written || !verify || verify.size() != (count + 1) * sizeof(memory) ||
      !verify.seek(count * sizeof(memory)) || !readFirst(verify, row) || memcmp(&memory, &row, sizeof(memory)) != 0) {
    return FirstSave::Failed;
  }
  verify.close();
  return LittleFS.rename(firstsStaged, firstsPath) ? FirstSave::Saved : FirstSave::Failed;
}
