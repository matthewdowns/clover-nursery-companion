// What the tests of the daily work on the log's files share: a log with every case in it, and ways to
// compare it entry by entry. Included once by each test.
#pragma once
#include <assert.h>
#include <string.h>
#include <algorithm>
#include <functional>
#include <map>
#include <string>
#include <vector>
#include "board.h"
#include "handmade.h"
#include "store/CareLog.h"
#include "store/Kinds.h"

using namespace clover;
using board::chip;
using Tended = CareLog::Tended;

namespace {

constexpr uint32_t day = 24 * 60 * 60;
constexpr uint32_t start = handmade::at;
constexpr uint32_t later = start + 31 * day;
constexpr const char* secret = "Rowan's lost words";
constexpr uint8_t kindNote = 12, kindBottle = 2, kindUnknown = 99;

Draft draft;

struct Store {
  Flash files;
  CareLog care {files};

  Store() {
    files.begin();
    care.begin(board::random);
    while (care.state() == CareLog::State::Loading) care.loadSome();
  }
  bool ready() const { return care.state() == CareLog::State::Ready; }
};

struct Made {
  uint64_t id;
  uint32_t rev = 1;
  std::string note;
  uint8_t kind = kindNote;
  uint8_t flags = 0;
  uint32_t removedAt = 0;
};

const Draft& entry(const Made& made) {
  draft.clear();
  draft.kind = made.kind;
  draft.id = made.id;
  draft.flags = made.flags;
  draft.at = start;
  draft.by = 2;
  draft.phone = 3;
  draft.set(fieldRev, made.rev);
  draft.set(fieldChildren, 1);
  draft.set(fieldSource, 1);
  if (made.kind == kindBottle) draft.set(16, 900);
  if (made.kind == kinds::kindPerson) draft.set(kinds::fieldNumber, 2);
  if (!made.note.empty()) draft.set(fieldNote, made.note.data(), made.note.size());
  if (made.removedAt) {
    draft.set(fieldRemovedAt, made.removedAt);
    draft.set(fieldEditedBy, 1);
  }
  return draft;
}

bool save(Store& s, const Made& made, CareLog::Use use = CareLog::Use::New) {
  return s.care.stage(entry(made), start, use) && s.care.commit() == CareLog::Saved::Yes;
}

std::string words(uint64_t id, size_t size) {
  std::string all;
  while (all.size() < size) all += "word" + std::to_string(id * 7919 + all.size()) + " ";
  return all.substr(0, size);
}

// Ids whose text is to go. Each has it in an early version.
constexpr uint64_t gone = 501, goneAlone = 502, goneLate = 503;
bool goes(uint64_t id) { return id >= gone && id <= goneLate; }

// A log with every case in it, over `size` bytes of entries that stay.
void fill(Store& s, uint32_t entries, size_t size) {
  assert(save(s, {gone, 1, std::string("first ") + secret}));
  assert(save(s, {goneAlone, 1, secret, kindBottle}));
  assert(save(s, {601, 1, "edited, before"}));
  for (uint32_t i = 0; i < entries; ++i) {
    assert(save(s, {1000 + i, 1, words(i, size)}));
    if (i == entries / 2) {
      assert(save(s, {gone, 2, std::string("second ") + secret}));
      assert(save(s, {goneLate, 1, std::string("late ") + secret}));
    }
  }
  assert(save(s, {601, 2, "edited, after"}));
  assert(save(s, {602, 1, "removed lately", kindNote, flagRemoved, later - 2 * day}));
  assert(save(s, {603, 1, "a person", kinds::kindPerson, flagRemoved, start}));
  assert(save(s, {604, 1, "from newer firmware", kindUnknown, flagRemoved, start}));
  assert(save(s, {605, 1, "an item", kinds::kindItem, flagRemoved, start}));
  assert(save(s, {606, 1, "", kindNote, flagRemoved, start}));  // Nothing to take away
  assert(save(s, {gone, 3, std::string("third ") + secret, kindNote, flagRemoved, start}));
  assert(save(s, {goneAlone, 2, "", kindBottle, flagRemoved, start}));
  assert(save(s, {goneLate, 2, secret, kindNote, flagRemoved, start}));
}

using Bytes = std::vector<uint8_t>;
struct Version {
  uint64_t id;
  uint32_t rev;
  Bytes bytes;
};
using All = std::map<uint32_t, Version>;  // By seq

All everything(const CareLog& care) {
  All all;
  uint32_t before = 0;
  care.changes(0, [&](uint32_t seq, const Record& record, bool latest) {
    assert(seq > before);
    before = seq;
    // Rebuilt from the record, so its place doesn't matter.
    assert(draft.copy(record));
    Bytes bytes(recordMax + 16);
    bytes.resize(draft.encode(record.seqStep(), bytes.data(), bytes.size()));
    all[seq] = {record.id(), record.rev(), bytes};
    if (latest) assert(care.latest(record.id()).rev() == record.rev());
    return true;
  });
  care.all([&](uint32_t seq, const Record& record) { assert(all[seq].id == record.id()); });
  return all;
}

bool textLeft(const Version& version) {
  const Record record(version.bytes.data());
  Field field;
  return record.find(fieldNote, field) || record.find(16, field);
}

// Everything in `before` is still there with its seq and rev, the same to the byte unless its text goes.
// Returns how many versions still hold text that has to go.
int compare(const All& before, const All& after) {
  int left = 0;
  for (const auto& [seq, was] : before) {
    const auto found = after.find(seq);
    assert(found != after.end() && found->second.id == was.id && found->second.rev == was.rev);
    const Version& is = found->second;
    if (is.bytes == was.bytes) {
      left += goes(was.id) && textLeft(was);
      continue;
    }
    assert(goes(was.id) && !textLeft(is));
    const Record old(was.bytes.data()), now(is.bytes.data());
    assert(now.flags() == (old.flags() | flagTextDropped) && now.at() == old.at() && now.by() == 2 && now.phone() == 3);
    for (uint8_t field : {fieldChildren, fieldSource, fieldRemovedAt, fieldEditedBy}) {
      assert(now.value(field) == old.value(field));
    }
  }
  return left;
}

bool onChip(const char* text) {
  return std::search(chip.bytes.begin(), chip.bytes.end(), text, text + strlen(text)) != chip.bytes.end();
}

// The whole of the work, as the store task does it. False if it was refused `tries` times. No piece may rest:
// the store task holds the log's lock around it, and a request may be waiting for that.
bool tend(CareLog& care, uint32_t utc, int tries = 1, const std::function<void()>& between = nullptr, bool pack = false) {
  while (true) {
    const long rests = board::rests;
    const Tended done = care.tendSome(utc, pack);
    assert(board::rests == rests);
    if (done == Tended::Done) return true;
    if (done == Tended::Refused && --tries == 0) return false;
    if (between) between();
  }
}

struct Kept {
  std::vector<uint8_t> bytes = chip.bytes;
  std::map<std::string, std::string> nvs = board::nvs;

  void restore() const {
    chip.bytes = bytes;
    board::nvs = nvs;
    board::power();
  }
};

void newBoard(uint32_t blocks = 100) {
  board::blank(blocks);
  board::nvsOnChip = true;
}

// All text that had to go has gone, for this start and the next.
void finished(const All& before, const Store& s, bool plain = true) {
  assert(compare(before, everything(s.care)) == 0);
  assert(!onChip(secret));
  assert(!plain || (onChip("edited, before") && onChip("removed lately") && onChip("a person") && onChip("from newer firmware")));
  Store again;
  assert(again.ready() && everything(again.care).size() == everything(s.care).size());
  assert(compare(before, everything(again.care)) == 0);
  assert(again.care.seq() == s.care.seq() && again.care.badBytes() == 0 && again.care.missing() == 0);
}

}  // namespace
