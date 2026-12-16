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

Growth measure(uint32_t id, uint32_t day, uint16_t grams, uint8_t author = 1) {
  Growth row{};
  row.id = id;
  row.day = day;
  row.grams = grams;
  row.author = author;
  return row;
}

int main() {
  // Add, replace in place of the old copy, and keep other measurements.
  auto put_growth = [](const Growth& row, bool remove = false) {
    return put(growthPath, 3, row, [&](const Growth& other) { return other.id == row.id; }, remove);
  };
  assert(put_growth(measure(1, 20261201, 3400)));
  assert(put_growth(measure(2, 20261201, 0, 2)));
  assert(put_growth(measure(1, 20261201, 3450)));
  auto rows = all<Growth>(growthPath);
  assert(rows.size() == 2 && rows[0].author == 2 && rows[1].id == 1 && rows[1].grams == 3450);

  // A full file drops the oldest record for a new one, never for a replacement.
  assert(put_growth(measure(3, 20261202, 3500)));
  assert(put_growth(measure(3, 20261202, 3510)));
  assert(all<Growth>(growthPath).size() == 3);
  assert(put_growth(measure(4, 20261203, 3600, 2)));
  rows = all<Growth>(growthPath);
  assert(rows.size() == 3 && rows[0].id == 1 && rows[0].author == 1 && rows[2].day == 20261203);

  // Removing the last records removes the file.
  for (const auto& row : all<Growth>(growthPath)) assert(put_growth(row, true));
  assert(!LittleFS.exists(growthPath) && all<Growth>(growthPath).empty());
  assert(put_growth(measure(5, 20261204, 3700), true) && !LittleFS.exists(growthPath));

  // A failed switch keeps the previous copy intact.
  assert(put_growth(measure(6, 20261205, 3800)));
  mockFiles().failRename = 1;
  assert(!put_growth(measure(7, 20261205, 3900, 2)));
  rows = all<Growth>(growthPath);
  assert(rows.size() == 1 && rows[0].grams == 3800);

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
