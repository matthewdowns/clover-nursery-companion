// Checks the segmented care log on a computer, with LittleFS kept in memory.
// c++ -std=c++17 -Itests/mock -INurseryCompanionWeb tests/timeline.cpp -o timeline-test && ./timeline-test
#include <algorithm>
#include <cassert>
#include <cstdio>
#include <string>
#include <vector>

#include "LittleFS.h"
#include "CareBackup.h"
#include "Timeline.h"

namespace {

constexpr uint32_t day = 1781000000;

CareEvent entry(uint32_t epoch, uint32_t requestId, EventKind kind = EventKind::Feed, const char* note = "",
                uint8_t subtype = 1, uint8_t who = 1) {
  CareEvent event{};
  event.epoch = epoch;
  event.requestId = requestId;
  event.kind = kind;
  event.subtype = subtype;
  event.quantity = kind == EventKind::Feed ? 12 : 0;
  event.fullness = kind == EventKind::Diaper ? 2 : 0;
  event.colorAndCaregiver = static_cast<uint8_t>(who << 6);
  snprintf(event.notes, sizeof(event.notes), "%s", note);
  return event;
}

size_t careFiles(char type) {
  size_t count = 0;
  for (const auto& file : mockFiles().files) {
    const auto& name = file.first;
    if (name.rfind("/care-", 0) == 0 && name.back() == type && name[name.size() - 2] == '.') ++count;
  }
  return count;
}

std::vector<CareEvent> readAll(const Timeline& timeline) {
  std::vector<CareEvent> all;
  Timeline::Reader reader(timeline);
  CareEvent event{};
  while (reader.next(event, true)) all.push_back(event);
  assert(all.size() == timeline.size());
  return all;
}

// The same bytes the firmware sends as a backup.
std::string backup(const Timeline& timeline) {
  std::string body;
  for (CareEvent event : readAll(timeline)) {
    event.noteAt = 0;
    body.append(reinterpret_cast<const char*>(static_cast<const CareRecord*>(&event)), sizeof(CareRecord));
    body.append(event.notes, event.noteLength);
  }
  assert(body.size() == timeline.backupBytes());
  uint8_t header[CareBackup::headerSize];
  memcpy(header, CareBackup::signature, CareBackup::signatureSize);
  CareBackup::putWord(header + CareBackup::signatureSize, timeline.size());
  CareBackup::putWord(header + CareBackup::signatureSize + 4, body.size());
  uint8_t footer[4];
  CareBackup::putWord(footer, CareBackup::hash(CareBackup::initialHash, reinterpret_cast<const uint8_t*>(body.data()), body.size()));
  return std::string(reinterpret_cast<char*>(header), sizeof(header)) + body + std::string(reinterpret_cast<char*>(footer), 4);
}

// Feeds a backup in uneven pieces, as uploads arrive. Returns whether the frame was whole.
bool upload(Timeline& timeline, CareBackup& frame, const std::string& file, size_t stopAfter = SIZE_MAX) {
  size_t at = 0, piece = 1;
  while (at < file.size() && at < stopAfter) {
    const size_t length = std::min({piece, file.size() - at, stopAfter - at});
    if (!frame.consume(reinterpret_cast<const uint8_t*>(file.data()) + at, length, sizeof(CareRecord), noteLimit,
        Timeline::capacity(), [&](const uint8_t* bytes, size_t size) { return timeline.restoreBytes(bytes, size); })) {
      return false;
    }
    at += length;
    piece = piece * 3 % 1499 + 1;
  }
  return frame.complete();
}

void sameLog(const Timeline& a, const Timeline& b) {
  const auto left = readAll(a), right = readAll(b);
  assert(left.size() == right.size());
  for (size_t i = 0; i < left.size(); ++i) {
    CareRecord x = left[i], y = right[i];
    x.noteAt = y.noteAt = 0;
    assert(memcmp(&x, &y, sizeof(x)) == 0 && strcmp(left[i].notes, right[i].notes) == 0);
  }
  assert(a.latest(EventKind::Feed) == b.latest(EventKind::Feed));
  assert(a.latest(EventKind::Diaper) == b.latest(EventKind::Diaper));
  assert(a.latestBottle().id == b.latestBottle().id);
  for (size_t i = 0; i < 3; ++i) assert(a.recentCare()[i].id == b.recentCare()[i].id);
}

void basics() {
  mockFiles().files.clear();
  Timeline timeline;
  assert(timeline.begin() && timeline.size() == 0);

  auto feed = entry(day, 11, EventKind::Feed, "Sleepy latch");
  assert(timeline.append(feed) == SaveResult::Saved && feed.id == 1);
  auto change = entry(day + 600, 12, EventKind::Diaper, "", 2);
  assert(timeline.append(change) == SaveResult::Saved && change.id == 2);
  auto bottle = entry(day - 600, 13, EventKind::Feed, "Bottle before", 2, 2);
  assert(timeline.append(bottle) == SaveResult::Saved && bottle.id == 3);
  assert(timeline.latest(EventKind::Feed) == day && timeline.latest(EventKind::Diaper) == day + 600);
  assert(timeline.latestBottle().id == 3);
  assert(timeline.recentCare()[0].id == 2 && timeline.recentCare()[1].id == 1 && timeline.recentCare()[2].id == 3);
  assert(careFiles('e') == 1 && careFiles('n') == 1);

  auto all = readAll(timeline);
  assert(!strcmp(all[0].notes, "Sleepy latch") && !all[1].notes[0] && !strcmp(all[2].notes, "Bottle before"));

  // A retry finds the first save. A different entry with the same request is refused.
  auto retry = entry(day, 11, EventKind::Feed, "Sleepy latch");
  assert(timeline.append(retry) == SaveResult::AlreadySaved && retry.id == 1);
  auto changed = entry(day, 11, EventKind::Feed, "Different words");
  assert(timeline.append(changed) == SaveResult::Conflict);
  assert(timeline.size() == 3);

  // An edit keeps who logged it and replaces the note.
  auto edit = entry(day + 1200, 21, EventKind::Feed, "Long, calm feed", 1, 2);
  edit.id = 1;
  assert(timeline.update(edit, 99, false) == SaveResult::Conflict);
  assert(timeline.update(edit, 11, false) == SaveResult::Saved);
  assert(timeline.update(edit, 11, false) == SaveResult::AlreadySaved);
  all = readAll(timeline);
  assert(!strcmp(all[0].notes, "Long, calm feed") && all[0].caregiver() == 1 && all[0].epoch == day + 1200);
  assert(all[0].createRequestId == 11 && all[0].createEpoch == day);
  assert(timeline.latest(EventKind::Feed) == day + 1200 && timeline.recentCare()[0].id == 1);
  // The original request now reports the entry as already saved, since it was edited after.
  auto late = entry(day, 11, EventKind::Feed, "Sleepy latch");
  assert(timeline.append(late) == SaveResult::AlreadySaved && late.id == 1);

  // An edit that keeps the note does not write it again.
  const size_t notes = mockFiles().files["/care-1.n"]->size();
  auto again = edit;
  again.requestId = 22;
  again.quantity = 30;
  assert(timeline.update(again, 21, false) == SaveResult::Saved);
  assert(mockFiles().files["/care-1.n"]->size() == notes);

  // Removing the newest feed brings back the next one.
  CareEvent undo{};
  undo.id = 1;
  undo.requestId = 23;
  assert(timeline.update(undo, 22, true) == SaveResult::Saved);
  assert(timeline.latest(EventKind::Feed) == day - 600 && timeline.recentCare()[0].id == 2);
  assert(timeline.update(undo, 22, true) == SaveResult::AlreadySaved);
  undo.requestId = 24;
  assert(timeline.update(undo, 23, true) == SaveResult::Missing);
  CareEvent missing{};
  missing.id = 40;
  missing.requestId = 5;
  assert(timeline.update(missing, 1, true) == SaveResult::Missing);

  Timeline reloaded;
  assert(reloaded.begin());
  sameLog(timeline, reloaded);
  assert(reloaded.backupBytes() == timeline.backupBytes());
}

// The newest breastfeed's side survives a bottle after it, an undo and a restart.
void nursingSide() {
  mockFiles().files.clear();
  Timeline timeline;
  assert(timeline.begin());
  auto left = entry(day, 31);
  left.fullness = 1;
  assert(timeline.append(left) == SaveResult::Saved);
  auto bottle = entry(day + 3600, 32, EventKind::Feed, "", 2);
  assert(timeline.append(bottle) == SaveResult::Saved);
  assert(timeline.latestNursing().id == left.id && timeline.latestNursing().side == 1);
  assert(timeline.latestRecord(EventKind::Feed).side() == 0);
  auto right = entry(day + 7200, 33);
  right.fullness = 2;
  assert(timeline.append(right) == SaveResult::Saved);
  assert(timeline.latestNursing().side == 2 && timeline.latestNursing().epoch == day + 7200);
  assert(timeline.latestRecord(EventKind::Feed).side() == 2);
  CareEvent undo{};
  undo.id = right.id;
  undo.requestId = 34;
  assert(timeline.update(undo, 33, true) == SaveResult::Saved);
  assert(timeline.latestNursing().id == left.id && timeline.latestNursing().side == 1);
  Timeline reloaded;
  assert(reloaded.begin() && reloaded.latestNursing().id == left.id && reloaded.latestNursing().side == 1);
}

void segmentsAndRollover() {
  mockFiles().files.clear();
  Timeline timeline;
  assert(timeline.begin());
  const size_t total = Timeline::capacity() + 5;
  for (size_t i = 0; i < total; ++i) {
    auto event = entry(day + i * 60, static_cast<uint32_t>(i + 1), i % 3 ? EventKind::Diaper : EventKind::Feed,
                       i % 50 == 0 ? "A note" : "", i % 3 ? 1 : 2);
    assert(timeline.append(event) == SaveResult::Saved && event.id == i + 1);
    if (i + 1 == Timeline::segmentRecords * 3) {
      assert(careFiles('e') == 3 && timeline.size() == i + 1);
      // A retry in the first segment is still found.
      auto retry = entry(day + 48 * 60, 49, EventKind::Feed, "", 2);
      assert(timeline.append(retry) == SaveResult::AlreadySaved && retry.id == 49);
      // An edit in a middle segment.
      auto edit = entry(day + 1500 * 60, 9001, EventKind::Feed, "Moved", 2);
      edit.id = 1501;
      assert(timeline.update(edit, 1501, false) == SaveResult::Saved);
      Timeline::Reader reader(timeline);
      CareEvent read{};
      assert(reader.at(1500, read, true) && read.id == 1501 && !strcmp(read.notes, "Moved"));
      assert(reader.at(5, read) && read.id == 6 && reader.at(2047, read) && read.id == 2048);
    }
  }
  // The new entry after a full log removes the oldest segment.
  assert(careFiles('e') == Timeline::segmentLimit);
  assert(timeline.size() == Timeline::capacity() - Timeline::segmentRecords + 5);
  assert(!mockFiles().files.count("/care-1.e") && !mockFiles().files.count("/care-1.n"));
  auto all = readAll(timeline);
  assert(all.front().id == Timeline::segmentRecords + 1 && all.back().id == total);
  assert(timeline.latest(EventKind::Feed) == all.back().epoch || timeline.latest(EventKind::Feed) == all[all.size() - 2].epoch ||
         timeline.latest(EventKind::Feed) == all[all.size() - 3].epoch);
  Timeline reloaded;
  assert(reloaded.begin());
  sameLog(timeline, reloaded);

  // Reading backwards, as the journal does.
  Timeline::Reader reader(timeline);
  CareEvent read{};
  for (size_t i = timeline.size(); i-- > timeline.size() - 2000;) assert(reader.at(i, read) && read.id == all[i].id);
}

void notesBudget() {
  mockFiles().files.clear();
  Timeline timeline;
  assert(timeline.begin());
  std::string note(noteLimit, 'n');
  for (size_t i = 0; i < 7000; ++i) {
    auto event = entry(day + i * 60, static_cast<uint32_t>(i + 1), EventKind::Feed, note.c_str());
    assert(timeline.append(event) == SaveResult::Saved);
  }
  size_t bytes = 0;
  for (const auto& file : mockFiles().files) bytes += file.second->size();
  assert(bytes <= Timeline::byteBudget && timeline.size() < 7000 && timeline.size() > 4000);
}

void restore() {
  mockFiles().files.clear();
  Timeline source;
  assert(source.begin());
  for (size_t i = 0; i < 2500; ++i) {
    auto event = entry(day + i * 97, static_cast<uint32_t>(i + 7), i % 2 ? EventKind::Diaper : EventKind::Feed,
                       i % 7 ? "" : "Notes survive the trip", i % 4 ? 1 : 3, static_cast<uint8_t>(i % 3));
    assert(source.append(event) == SaveResult::Saved);
  }
  CareEvent undo{};
  undo.id = 2500;
  undo.requestId = 1;
  assert(source.update(undo, 2506, true) == SaveResult::Saved);
  const std::string file = backup(source);
  const auto saved = mockFiles().files;

  // Whole restore.
  mockFiles().files.clear();
  Timeline target;
  assert(target.begin() && target.emptyForRestore() && target.beginRestore());
  CareBackup frame;
  assert(upload(target, frame, file));
  assert(target.finishRestore(frame.records));
  sameLog(source, target);
  assert(!mockFiles().files.count("/care-restore.run") && careFiles('e') == 3);
  Timeline reloaded;
  assert(reloaded.begin());
  sameLog(source, reloaded);
  auto next = entry(day + 400000, 777);
  assert(target.append(next) == SaveResult::Saved && next.id == 2501);
  assert(!target.emptyForRestore() && !target.beginRestore());

  // A power cut during a restore leaves an empty log at the next start.
  mockFiles().files.clear();
  mockFiles().files["/hearts.v1"] = std::make_shared<std::string>("kept");
  Timeline cut;
  assert(cut.begin() && cut.beginRestore());
  CareBackup partial;
  assert(!upload(cut, partial, file, file.size() / 2));
  Timeline restarted;
  assert(restarted.begin() && restarted.size() == 0 && careFiles('e') == 0 && careFiles('n') == 0);
  assert(!mockFiles().files.count("/care-restore.run") && mockFiles().files.count("/hearts.v1"));

  // A damaged backup is refused and leaves nothing behind.
  std::string damaged = file;
  damaged[CareBackup::headerSize + 40] ^= 1;
  Timeline refused;
  assert(refused.begin() && refused.beginRestore());
  CareBackup check;
  assert(!upload(refused, check, damaged));
  refused.abortRestore();
  assert(refused.size() == 0 && careFiles('e') == 0 && !mockFiles().files.count("/care-restore.run"));

  // A record out of order stops the restore at once.
  std::string shuffled = file;
  std::swap_ranges(&shuffled[CareBackup::headerSize + 4], &shuffled[CareBackup::headerSize + 8],
                   &shuffled[CareBackup::headerSize + 36]);
  Timeline stopped;
  assert(stopped.begin() && stopped.beginRestore());
  CareBackup order;
  assert(!upload(stopped, order, shuffled) && !stopped.restoring());
  assert(careFiles('e') == 0 && !mockFiles().files.count("/care-restore.run"));
  mockFiles().files = saved;
}

void recovery() {
  mockFiles().files.clear();
  Timeline timeline;
  assert(timeline.begin());
  for (uint32_t i = 1; i <= 10; ++i) {
    auto event = entry(day + i, i, EventKind::Feed, "x");
    assert(timeline.append(event) == SaveResult::Saved);
  }
  // A notes file whose segment was already removed, and half a record from a cut write.
  mockFiles().files["/care-0.n"] = std::make_shared<std::string>("orphan");
  mockFiles().files["/care-1.e"]->append("half");
  Timeline restarted;
  assert(restarted.begin() && restarted.size() == 10 && !mockFiles().files.count("/care-0.n"));
  auto event = entry(day + 99, 99);
  assert(restarted.append(event) == SaveResult::Saved && event.id == 11);
  assert(mockFiles().files["/care-1.e"]->size() == 11 * sizeof(CareRecord));
  Timeline again;
  assert(again.begin() && again.size() == 11);

  // A failed write reports failure and the log still opens.
  mockFiles().failWrites = 1;
  auto failed = entry(day + 100, 100);
  assert(again.append(failed) == SaveResult::Failed);
  Timeline after;
  assert(after.begin() && after.size() == 11);

  // A gap between segments is damage, not something to guess about.
  mockFiles().files["/care-3.e"] = std::make_shared<std::string>();
  Timeline gap;
  assert(!gap.begin());
  mockFiles().files.erase("/care-3.e");

  // Erasing removes every care file and nothing else.
  mockFiles().files["/care-events.v3"] = std::make_shared<std::string>("old");
  mockFiles().files["/firsts.v1"] = std::make_shared<std::string>("kept");
  assert(Timeline::eraseStored());
  for (const auto& file : mockFiles().files) assert(file.first.rfind("/care", 0) != 0);
  assert(mockFiles().files.count("/firsts.v1"));
}

}  // namespace

// Old bottles are in tenths of an ounce, new ones in tenths of a milliliter.
void bottleAmounts() {
  assert(validBottle(0) && validBottle(999) && validBottle(10001) && validBottle(19990));
  assert(!validBottle(1000) && !validBottle(10000) && !validBottle(19991));
  assert(bottleTenthsOfMl(0) == 0 && bottleTenthsOfMl(35) == 1035 && bottleTenthsOfMl(999) == 29544);
  assert(bottleTenthsOfMl(10001) == 1 && bottleTenthsOfMl(10625) == 625 && bottleTenthsOfMl(19990) == 9990);
}

int main() {
  bottleAmounts();
  basics();
  nursingSide();
  segmentsAndRollover();
  notesBudget();
  restore();
  recovery();
  puts("Care log checks passed.");
}
