// Host tests for the daily work on the log's files: the text of entries removed long ago leaves the flash
// itself, and nothing else changes, whatever stops the work and wherever.
#include <assert.h>
#include <stdio.h>
#include <string.h>
#include "tending.h"

namespace {

void basicTests() {
  newBoard();
  Store s;
  fill(s, 60, 1400);  // Two files
  const All before = everything(s.care);
  assert(onChip(secret));

  // A clock that can't be trusted changes nothing. Nor does a day too early.
  const Kept was;
  assert(tend(s.care, 0) && chip.bytes == was.bytes);
  assert(tend(s.care, start + 29 * day) && chip.bytes == was.bytes);

  const uint32_t seq = s.care.seq();
  assert(tend(s.care, later));
  finished(before, s);
  // Phones that had everything hear of the three, and only of them.
  std::vector<uint64_t> heard;
  s.care.changes(seq, [&](uint32_t, const Record& record, bool latest) {
    assert(latest && record.removed() && (record.flags() & flagTextDropped));
    assert(record.value(fieldRemovedAt) == start && record.value(fieldEditedBy) == 1);
    Field field;
    assert(!record.find(fieldNote, field) && !record.find(16, field));
    heard.push_back(record.id());
    return true;
  });
  std::sort(heard.begin(), heard.end());
  assert((heard == std::vector<uint64_t> {gone, goneAlone, goneLate}));
  assert(s.care.latest(gone).rev() == 4 && s.care.version(gone, 1).present());

  // Once is enough.
  const Kept done;
  assert(tend(s.care, later + day) && chip.bytes == done.bytes);
  assert(save(s, {9999, 1, "life goes on"}));
  Store again;
  assert(again.care.latest(9999).present());
}

void cutTests() {
  newBoard();
  {
    Store s;
    fill(s, 40, 1450);
  }
  const Kept before;
  All all;
  long operations;
  {
    Store s;
    all = everything(s.care);
    board::power();
    assert(tend(s.care, later));
    operations = chip.operations;
    finished(all, s);
  }
  long points = 0, again = 0;
  for (int torn = 0; torn < 3; ++torn) {
    for (long cut = 0; cut < operations; ++cut, ++points) {
      before.restore();
      chip.torn = torn;
      chip.cutAt = cut;
      {
        Store s;
        assert(!tend(s.care, later) || cut == operations - 1);
        compare(all, everything(s.care));
      }
      // The start after it is cut too, at a point that differs each time.
      board::power();
      chip.cutAt = (cut * 7 + torn * 31) % 97;
      {
        Store s;
        if (s.ready()) {
          again += !tend(s.care, later);
          compare(all, everything(s.care));
        }
      }
      board::power();
      Store s;
      assert(s.ready() && s.care.readOnly() == CareLog::ReadOnly::No && s.care.badBytes() == 0 && s.care.missing() == 0);
      compare(all, everything(s.care));
      assert(tend(s.care, later));
      finished(all, s);
    }
  }
  assert(again > points / 2);
  printf("Removed text: the power cut at each of %ld points, and again in the next start\n", points);
}

// Flash that says no while the board stays up, for one operation or for several.
void refusedTests() {
  newBoard();
  {
    Store s;
    fill(s, 40, 1450);
  }
  const Kept before;
  long operations;
  All all;
  {
    Store s;
    all = everything(s.care);
    board::power();
    assert(tend(s.care, later));
    operations = chip.operations;
  }
  for (int torn = 0; torn < 3; ++torn) {
    for (long count : {1, 5}) {
      for (long from = 0; from < operations; ++from) {
        before.restore();
        chip.torn = torn;
        Store s;
        board::power();
        chip.failFrom = from;
        chip.failCount = count;
        assert(tend(s.care, later, 20));
        compare(all, everything(s.care));
        board::power();
        assert(save(s, {9999, 1, "saved after it"}));
        {
          Store again;
          assert(again.care.latest(9999).present() && again.care.missing() == 0);
          assert(tend(again.care, later));
          assert(compare(all, everything(again.care)) == 0 && !onChip(secret));
        }
      }
    }
  }
  // A save finds out first, straight after the failure.
  for (int torn = 0; torn < 3; ++torn) {
    for (long from = 0; from < operations; ++from) {
      before.restore();
      chip.torn = torn;
      Store s;
      board::power();
      chip.failFrom = from;
      chip.failCount = 1;
      if (tend(s.care, later)) continue;
      const bool saved = save(s, {9999, 1, "saved after it"});
      if (!saved) assert(save(s, {9999, 1, "saved after it"}));
      Store again;
      assert(again.care.latest(9999).present() && again.care.missing() == 0);
      compare(all, everything(again.care));
      assert(tend(s.care, later) && compare(all, everything(s.care)) == 0 && !onChip(secret));
    }
  }
}

// Saves between every two pieces of it, into the file being written again too.
void busyTests() {
  for (int every : {1, 7, 19}) {
    newBoard(200);
    Store s;
    fill(s, 40, 1450);
    const All before = everything(s.care);
    int turn = 0;
    uint64_t id = 20000;
    assert(tend(s.care, later, 40, [&] {
      if (++turn % every || id >= 20030) return;
      ++id;
      assert(save(s, {id, 1, "saved while it works"}));
    }));
    finished(before, s);
    Store again;
    for (uint64_t one = 20001; one <= id; ++one) assert(again.care.latest(one).present());
    assert(id > 20003);
  }
}

// Start over at every piece of it. Nothing may be left, and the work must not touch the new store.
void startOverTests() {
  newBoard();
  {
    Store s;
    fill(s, 40, 1450);
  }
  const Kept before;
  int turns = 0;
  {
    Store s;
    assert(tend(s.care, later, 1, [&] { ++turns; }));
  }
  for (int at = 0; at < turns; ++at) {
    before.restore();
    Store s;
    for (int i = 0; i < at; ++i) s.care.tendSome(later);
    assert(s.care.startOver(3));
    assert(s.care.tendSome(later) == Tended::Done);
    while (s.care.state() == CareLog::State::Erasing) assert(s.care.eraseSome(nullptr) != CareLog::Erasing::Refused);
    assert(tend(s.care, later));
    assert(s.ready() && s.care.entries() == 0 && !onChip(secret) && !onChip("word"));
    assert(save(s, {9999, 1, "a new start"}));
    Store again;
    assert(again.care.latest(9999).present() && again.care.missing() == 0 && again.care.badBytes() == 0);
  }
}

// An entry removed while the time was unknown keeps its text for 30 days from the first time that's sure.
void clockTests() {
  newBoard();
  Store s;
  assert(save(s, {1, 1, secret, kindNote, flagRemoved}));
  assert(save(s, {2, 1, secret, kindNote, flagRemoved, later + 400 * day}));  // By a clock that was wrong
  assert(tend(s.care, 0) && s.care.seq() == 2);
  assert(tend(s.care, later) && s.care.seq() == 4 && onChip(secret));
  for (uint64_t id : {1, 2}) {
    const Record is = s.care.latest(id);
    Field note;
    assert(is.rev() == 2 && is.value(fieldRemovedAt) == later && !(is.flags() & flagTextDropped));
    assert(is.find(fieldNote, note) && note.value == strlen(secret));
  }
  assert(tend(s.care, later + 29 * day) && s.care.seq() == 4 && onChip(secret));
  assert(tend(s.care, later + 30 * day) && s.care.seq() == 6 && !onChip(secret));
  // What was begun goes on without the time.
  newBoard();
  {
    Store first;
    fill(first, 40, 1450);
    chip.cutAt = chip.operations + 60;
    assert(!tend(first.care, later));
  }
  board::power();
  Store next;
  assert(onChip(secret) && tend(next.care, 0) && !onChip(secret));
}

// As full as records can get it, with room history in the rest.
void fullTests() {
  newBoard(464);
  Store s;
  fill(s, 40, 1450);
  s.care.widen();
  uint64_t id = 30000;
  while (save(s, {++id, 1, words(id, 4000)}, CareLog::Use::Removal)) {
  }
  const All before = everything(s.care);
  const uint32_t used = s.care.usedBytes();
  {
    // All but 18 blocks: one more than writing a file again takes at most, and the folder.
    const uint32_t spare = s.files.totalBytes() - s.files.usedBytes();
    assert(spare > 18 * 4096);
    std::vector<uint8_t> room(spare - 18 * 4096, 7);
    handmade::append(s.files, "room/q202612", room);
  }
  assert(tend(s.care, later) && s.care.usedBytes() <= used + 4096);
  finished(before, s);

  // With less than that, nothing is lost, and it goes on once there's room.
  newBoard(100);
  Store tight;
  fill(tight, 40, 1450);
  const All all = everything(tight.care);
  handmade::append(tight.files, "room/q202612", std::vector<uint8_t>(tight.files.totalBytes() - tight.files.usedBytes() - 9 * 4096, 7));
  uint64_t more = 40000;
  assert(!tend(tight.care, later, 3, [&] { if (++more < 40100) assert(save(tight, {more, 1, "a save comes first"})); }));
  compare(all, everything(tight.care));
  assert(save(tight, {9999, 1, "still saves"}));
  assert(lfs_remove(tight.files.fs(), "room/q202612") == 0);
  assert(tend(tight.care, later));
  finished(all, tight);
}

size_t find(const char* text, size_t from = 0) {
  return size_t(std::search(chip.bytes.begin() + long(from), chip.bytes.end(), text, text + strlen(text)) - chip.bytes.begin());
}

// Bad bytes and lost headers. The seqs of what's left must be the same after the work as before it.
void damageTests() {
  for (int what = 0; what < 4; ++what) {
    newBoard(200);
    uint32_t last;
    {
      Store s;
      fill(s, 60, 1400);
      last = s.care.seq();
    }
    // What `changes` gives is in the order of the files, so these two are in the first and the second.
    const size_t first = find(words(5, 40).c_str()), second = find(words(58, 40).c_str());
    if (what & 1) memset(&chip.bytes[first], 0, 30);
    if (what & 2) memset(&chip.bytes[second], 0, 30);
    // The headers are at the start of the second file's first block.
    for (size_t block = 0; block < chip.bytes.size(); block += 4096) {
      if (chip.bytes[block] == 0xC5 && chip.bytes[block + 2] == CareLog::kindSegment) {
        uint32_t step = Record(&chip.bytes[block]).value(17);
        if (step > 1) memset(&chip.bytes[block], 0, 2 * Record::size(&chip.bytes[block]));
      }
    }
    Store s;
    assert(s.ready() && s.care.badBytes() > 0 && s.care.readOnly() == CareLog::ReadOnly::No);
    const All before = everything(s.care);
    const uint32_t seq = s.care.seq();
    assert(seq >= last && tend(s.care, later));
    assert(compare(before, everything(s.care)) == 0 && !onChip(secret));
    const All after = everything(s.care);
    Store again;
    assert(again.ready() && again.care.seq() >= s.care.seq());
    const All is = everything(again.care);
    assert(is.size() == after.size());
    for (const auto& [at, version] : after) {
      const auto found = is.find(at);
      assert(found != is.end() && found->second.bytes == version.bytes);
    }
    assert(save(again, {9999, 1, "after it"}) && again.care.seq() > seq);
  }

  // A file that can't be read: nothing in the log may be written, so nothing is.
  newBoard();
  {
    Store s;
    fill(s, 60, 1400);
  }
  chip.failReads = {find(words(5, 40).c_str())};
  Store s;
  assert(s.care.readOnly() == CareLog::ReadOnly::Unreadable);
  const long operations = chip.operations;
  assert(tend(s.care, later) && chip.operations == operations);
}

// What a phone sees while it works: an answer for each piece, always whole.
void readTests() {
  newBoard();
  Store s;
  fill(s, 60, 1400);
  const All before = everything(s.care);
  assert(tend(s.care, later, 1, [&] {
    compare(before, everything(s.care));
    assert(s.care.latest(601).rev() == 2 && s.care.version(601, 1).present());
  }));
}

}  // namespace

int main() {
  basicTests();
  readTests();
  cutTests();
  refusedTests();
  busyTests();
  startOverTests();
  clockTests();
  fullTests();
  damageTests();
  printf("Tend tests passed\n");
}
