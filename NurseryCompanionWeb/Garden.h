#pragma once

// One file per letter, so editing a single card never rewrites the rest.
namespace Garden {
constexpr char birthPath[] = "/birthday.v1";
constexpr char staged[] = "/letter.tmp";
constexpr unsigned slots = 8;
constexpr unsigned limit = 400;
struct Letter {
  uint32_t id;
  uint32_t when;
  // Bits 0-3: 0 at a time, 1 after the next feed, 2 after the next change. Bits 4-5: who wrote it and
  // bits 6-7: who it is for, each 0 for anyone or 1-2 for the profile's authors. Older letters are 0.
  uint8_t trigger;
  char text[limit + 1];
  uint8_t delivery() const { return trigger & 0x0f; }
  uint8_t from() const { return (trigger >> 4) & 0x03; }
  uint8_t to() const { return trigger >> 6; }
};

inline String path(unsigned slot) {
  return String(F("/letter-")) + slot + F(".v1");
}

inline bool validDate(uint32_t date) {
  if (!date) return true;
  const unsigned year = date / 10000, month = date / 100 % 100, day = date % 100;
  constexpr unsigned days[] = {0,31,28,31,30,31,30,31,31,30,31,30,31};
  return year >= 2024 && year <= 2099 && month >= 1 && month <= 12 && day >= 1 &&
         day <= days[month] + (month == 2 && year % 4 == 0);
}

inline bool put(unsigned slot, const Letter& letter) {
  const String name = path(slot);
  if (!letter.id) return !LittleFS.exists(name) || LittleFS.remove(name);
  File out = LittleFS.open(staged, "w");
  if (!out) return false;
  const auto written = out.write(reinterpret_cast<const uint8_t*>(&letter), sizeof(letter));
  out.close();
  if (written != sizeof(letter)) return false;
  File verify = LittleFS.open(staged, "r");
  if (!verify || verify.size() != sizeof(letter)) return false;
  uint8_t chunk[64];
  for (size_t offset = 0; offset < sizeof(letter); offset += sizeof(chunk)) {
    size_t n = sizeof(letter) - offset;
    if (n > sizeof(chunk)) n = sizeof(chunk);
    if (verify.read(chunk, n) != n || memcmp(chunk, reinterpret_cast<const uint8_t*>(&letter) + offset, n)) return false;
  }
  verify.close();
  return LittleFS.rename(staged, name.c_str());
}

// Append-only slot order, shared with medalCatalog in garden.js. Zero means unearned.
constexpr char medalPath[] = "/medals.v2";
enum Medal { Midnight, Chapter, Bottle, Double, Hundred, FirstFeed, FirstChange,
             Feeds25, Changes50, TwoVoices, TenPages, Care250, Care500, TagTeam, NightOwls, MedalCount };
struct Medals {
  uint32_t dates[MedalCount];
  // Nights when both parents fed between midnight and five, counted once per local day.
  uint32_t sharedNights;
  uint32_t lastSharedNight;
  void earn(Medal index, uint32_t epoch) {
    if (!dates[index]) dates[index] = epoch;
  }
};

inline bool erase() {
  for (const char* name : {birthPath, staged, medalPath}) {
    if (LittleFS.exists(name) && !LittleFS.remove(name)) return false;
  }
  for (unsigned i=1; i<=slots; ++i) if (!put(i, Letter{})) return false;
  return true;
}

struct Summary {
  uint32_t start, end, night, version;
  unsigned feeds, diapers, memories, firsts, entries;
  // Every feed and change in the log, for progress toward the counted medals.
  unsigned allFeeds, allChanges;
  unsigned feedsBy[3], diapersBy[3];
  unsigned nightBy;
  uint32_t sharedNightAt;
  bool bottle, doubleChange, early;
};
}
