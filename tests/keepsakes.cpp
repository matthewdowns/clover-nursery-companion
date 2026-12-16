// Host test for the keepsake record store: c++ -std=c++17 -Itests/mock -INurseryCompanionWeb tests/keepsakes.cpp
#include <cassert>
#include <cstdio>
#include <vector>

#include "Keepsakes.h"

using namespace Keepsakes;

template <typename T>
std::vector<T> all(const char* path) {
  std::vector<T> rows;
  assert(each<T>(path, [&](const T& row) { rows.push_back(row); return true; }));
  return rows;
}

Line line(uint32_t day, uint8_t author, const char* text) {
  Line row{};
  row.day = day;
  row.epoch = 1800000000;
  row.author = author;
  strncpy(row.text, text, lineLimit);
  return row;
}

bool sameDay(const Line& a, const Line& b) { return a.day == b.day && a.author == b.author; }

int main() {
  // Add, replace in place of the old copy, and keep other parents' lines.
  auto put_line = [](const Line& row, bool remove = false) {
    return put(linePath, 3, row, [&](const Line& other) { return sameDay(other, row); }, remove);
  };
  assert(put_line(line(20261201, 1, "First smile")));
  assert(put_line(line(20261201, 2, "Slept on my chest")));
  assert(put_line(line(20261201, 1, "First real smile")));
  auto rows = all<Line>(linePath);
  assert(rows.size() == 2 && rows[0].author == 2 && !strcmp(rows[1].text, "First real smile"));

  // A full file drops the oldest record for a new one, never for a replacement.
  assert(put_line(line(20261202, 1, "Bath")));
  assert(put_line(line(20261202, 1, "Warm bath")));
  assert(all<Line>(linePath).size() == 3);
  assert(put_line(line(20261203, 2, "Walk")));
  rows = all<Line>(linePath);
  assert(rows.size() == 3 && rows[0].day == 20261201 && rows[0].author == 1 && rows[2].day == 20261203);

  // Removing the last records removes the file.
  for (const auto& row : all<Line>(linePath)) assert(put_line(row, true));
  assert(!LittleFS.exists(linePath) && all<Line>(linePath).empty());
  assert(put_line(line(20261204, 1, "Nothing to remove"), true) && !LittleFS.exists(linePath));

  // A failed switch keeps the previous copy intact.
  assert(put_line(line(20261205, 1, "Kept")));
  mockFiles().failRename = 1;
  assert(!put_line(line(20261205, 2, "Lost to a power cut")));
  rows = all<Line>(linePath);
  assert(rows.size() == 1 && !strcmp(rows[0].text, "Kept"));

  // A file that is not a whole number of records is refused rather than misread.
  mockFiles().files[heartPath] = std::make_shared<std::string>("broken");
  size_t records;
  assert(!count<Heart>(heartPath, records));
  Heart heart{};
  heart.id = 7;
  assert(!put(heartPath, heartLimit, heart, [](const Heart&) { return false; }, false));

  // Erase clears every keepsake.
  mockFiles().files["/signature-1.v1"] = std::make_shared<std::string>("M0 0L1 1");
  assert(erase() && mockFiles().files.empty());
  puts("Keepsake add, replace, rollover, remove, power cut, damaged file and erase passed.");
}
