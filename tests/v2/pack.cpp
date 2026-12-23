// Host tests for packing the log's full files, and for all else that must go on working in a packed log:
// loading, saving, erasing the text of removed entries and starting over.
#include <esp_heap_caps.h>
#include <stdio.h>
#include "core/Calendar.h"
#include "store/Packed.h"
#include "store/RoomHistory.h"
#include "tending.h"

namespace {

Bytes readFile(Flash& files, const char* name) {
  FlashFile file(files);
  if (!file.open(name, LFS_O_RDONLY)) return {};
  Bytes bytes(file.size());
  assert(file.read(bytes.data(), bytes.size()) == long(bytes.size()));
  return bytes;
}

void writeFile(Flash& files, const char* name, const Bytes& bytes) {
  lfs_remove(files.fs(), name);
  handmade::append(files, name, bytes);
}

// How many files end like this.
int count(Flash& files, const char* end) {
  lfs_dir_t dir;
  lfs_info info;
  int found = 0;
  assert(lfs_dir_open(files.fs(), &dir, "care") == 0);
  while (lfs_dir_read(files.fs(), &dir, &info) > 0) found += info.type == LFS_TYPE_REG && strstr(info.name, end) != nullptr;
  lfs_dir_close(files.fs(), &dir);
  return found;
}

bool same(const All& before, const All& after) {
  if (before.size() != after.size()) return false;
  for (const auto& [seq, was] : before) {
    const auto found = after.find(seq);
    if (found == after.end() || found->second.id != was.id || found->second.bytes != was.bytes) return false;
  }
  return true;
}

bool pack(CareLog& care, int tries = 1, const std::function<void()>& between = nullptr) {
  return tend(care, 0, tries, between, true);
}

// Three files and a bit
void fillThree(Store& s) { fill(s, 100, 2000); }

// Pieces of a packed file, by which it's known on the chip
std::vector<std::string> marksOf(const Bytes& file) {
  std::vector<std::string> marks;
  for (size_t at = 2000; at + 32 < file.size(); at += 4096) marks.emplace_back(file.begin() + long(at), file.begin() + long(at) + 32);
  assert(marks.size() > 2);
  return marks;
}

bool onChip(const std::string& mark) {
  return std::search(chip.bytes.begin(), chip.bytes.end(), mark.begin(), mark.end(),
                     [](uint8_t a, char b) { return a == uint8_t(b); }) != chip.bytes.end();
}

void streamTests() {
  Bytes data(CareLog::segmentBytes), out(CareLog::fileMax);
  const std::string text = words(7, data.size());
  std::copy(text.begin(), text.end(), data.begin());
  packed::Packer packer;
  assert(packer.begin(CareLog::fileMax));
  int pieces = 1;
  while (packer.some(data.data(), uint32_t(data.size())) == packed::Went::On) ++pieces;
  assert(pieces >= 63 && packer.size < data.size() / 2);
  Bytes file(packer.file, packer.file + packer.size);
  packer.end();

  auto unpack = [&](const Bytes& from, uint32_t& done) {
    packed::Unpacker unpacker;
    assert(unpacker.begin());
    packed::Went went;
    while ((went = unpacker.some(from.data(), uint32_t(from.size()), out.data(), uint32_t(out.size()))) == packed::Went::On) {
    }
    done = unpacker.done;
    unpacker.end();
    return went == packed::Went::Done;
  };
  uint32_t size = 0, done;
  assert(packed::look(file.data(), uint32_t(file.size()), size) == packed::Header::Sound && size == data.size());
  assert(unpack(file, done) && done == data.size() && memcmp(out.data(), data.data(), done) == 0);
  // Cut short, or with any bit of its first part wrong, it ends all the same.
  for (size_t keep = 0; keep < file.size(); keep += 97) unpack(Bytes(file.begin(), file.begin() + long(keep)), done);
  for (size_t bit = 0; bit < 8 * 400; ++bit) {
    Bytes bad = file;
    bad[bit / 8] ^= uint8_t(1 << bit % 8);
    if (bit < 8 * packed::headerBytes) assert(packed::look(bad.data(), uint32_t(bad.size()), size) == packed::Header::Damaged);
    unpack(bad, done);
  }

  // No room for it: it says so, and writes nothing past the end.
  for (uint32_t most : {uint32_t(17), uint32_t(5000), uint32_t(file.size() - 1)}) {
    assert(packer.begin(most));
    packed::Went went;
    while ((went = packer.some(data.data(), uint32_t(data.size()))) == packed::Went::On) {
    }
    assert(went == packed::Went::Failed && packer.size <= most);
    packer.end();
  }
}

void basicTests() {
  newBoard(200);
  Store s;
  fillThree(s);
  const All before = everything(s.care);
  const uint32_t used = s.care.usedBytes(), seq = s.care.seq();
  const int files = count(s.files, ".log");
  assert(files >= 4);

  // Not unless it's allowed: while new firmware is on trial, it isn't.
  const Kept plain;
  assert(tend(s.care, 0) && chip.bytes == plain.bytes);

  // Phones have nothing to hear of it, and see a whole log at every moment.
  assert(pack(s.care, 1, [&] {
    if (chip.operations % 5 == 0) assert(same(before, everything(s.care)));
  }));
  assert(s.care.seq() == seq && same(before, everything(s.care)));
  assert(count(s.files, ".z") == files - 1 && count(s.files, ".log") == 1 && count(s.files, ".new") == 0);
  assert(s.care.usedBytes() < used * 2 / 3);
  const Kept done;
  assert(pack(s.care) && chip.bytes == done.bytes);

  {
    Store again;  // Which reads them, whether or not it may write them
    assert(again.ready() && same(before, everything(again.care)) && again.care.usedBytes() == s.care.usedBytes());
    assert(again.care.seq() == seq && again.care.badBytes() == 0 && again.care.lostFiles() == 0 && again.care.missing() == 0);
    assert(tend(again.care, 0) && chip.bytes == done.bytes);
    for (uint64_t id = 5000; id < 5040; ++id) assert(save(again, {id, 1, words(id, 2000)}));
  }
  Store more;
  for (uint64_t id = 5000; id < 5040; ++id) assert(more.care.latest(id).present());
  assert(compare(before, everything(more.care)) > 0 && more.care.version(gone, 1).present());

  // The text of a removed entry goes from a packed file too, and the file stays packed.
  std::vector<std::string> marks;
  for (int number = 1; number < files; ++number) {
    char name[32];
    snprintf(name, sizeof name, "care/%05d.z", number);
    const Bytes file = readFile(more.files, name);
    Bytes held(CareLog::fileMax);
    packed::Unpacker unpacker;
    assert(unpacker.begin());
    while (unpacker.some(file.data(), uint32_t(file.size()), held.data(), uint32_t(held.size())) == packed::Went::On) {
    }
    unpacker.end();
    if (std::search(held.begin(), held.end(), secret, secret + strlen(secret)) == held.end()) continue;
    for (const std::string& mark : marksOf(file)) marks.push_back(mark);
  }
  assert(marks.size() > 6);
  for (const std::string& mark : marks) assert(onChip(mark));
  assert(tend(more.care, later));
  for (const std::string& mark : marks) assert(!onChip(mark));
  assert(count(more.files, ".z") == files - 1);
  finished(before, more, false);
}

// The power goes at each operation of the whole work, and again in the start after it.
void cutAll(const char* what, bool mayPack, uint32_t utc) {
  const Kept before;
  All all;
  long operations;
  {
    Store s;
    all = everything(s.care);
    board::power();
    assert(tend(s.care, utc, 1, nullptr, mayPack));
    operations = chip.operations;
  }
  const bool erases = utc != 0;
  long points = 0, again = 0;
  for (int torn = 0; torn < 3; ++torn) {
    for (long cut = 0; cut < operations; ++cut, ++points) {
      before.restore();
      chip.torn = torn;
      chip.cutAt = cut;
      {
        Store s;
        assert(!tend(s.care, utc, 1, nullptr, mayPack) || cut == operations - 1);
        if (erases) compare(all, everything(s.care));
        else assert(same(all, everything(s.care)));
      }
      board::power();
      chip.cutAt = (cut * 7 + torn * 31) % (operations * 2 / 3);
      {
        Store s;
        if (s.ready()) again += !tend(s.care, utc, 1, nullptr, mayPack);
      }
      board::power();
      Store s;
      assert(s.ready() && s.care.readOnly() == CareLog::ReadOnly::No && s.care.badBytes() == 0 && s.care.missing() == 0);
      if (erases) compare(all, everything(s.care));
      else assert(same(all, everything(s.care)));
      assert(tend(s.care, utc, 1, nullptr, mayPack));
      assert(count(s.files, ".new") == 0 && (!mayPack || count(s.files, ".log") == 1));
      if (erases) finished(all, s, false);
      Store last;
      assert(last.care.usedBytes() == s.care.usedBytes());
      if (!erases) assert(same(all, everything(last.care)));
    }
  }
  assert(again > points / 4);
  printf("%s: the power cut at each of %ld points, and again in the next start\n", what, points);
}

void cutTests() {
  newBoard();
  {
    Store s;
    fill(s, 40, 1450);
    for (uint64_t id = 5000; id < 5010; ++id) assert(save(s, {id, 1, words(id, 4000)}));
  }
  const Kept plain;
  cutAll("Packing", true, 0);
  plain.restore();
  cutAll("Erasing, then packing", true, later);
  plain.restore();
  {
    Store s;
    assert(pack(s.care));
  }
  cutAll("Erasing in a packed log", false, later);
}

// Flash that says no while the board stays up, with a save straight after it.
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
    assert(tend(s.care, later, 1, nullptr, true));
    operations = chip.operations;
  }
  for (int torn = 0; torn < 3; ++torn) {
    for (long failures : {1, 5}) {
      for (long from = 0; from < operations; ++from) {
        before.restore();
        chip.torn = torn;
        Store s;
        board::power();
        chip.failFrom = from;
        chip.failCount = failures;
        tend(s.care, later, 1, nullptr, true);
        compare(all, everything(s.care));
        bool saved = false;
        for (int tries = 0; tries < 7 && !saved; ++tries) saved = save(s, {9999, 1, "saved after it"});
        assert(saved);
        {
          Store again;
          assert(again.care.latest(9999).present() && again.care.missing() == 0 && again.care.badBytes() == 0);
          compare(all, everything(again.care));
        }
        board::power();
        assert(tend(s.care, later, 2, nullptr, true));
        finished(all, s, false);
        assert(count(s.files, ".log") == 1);
      }
    }
  }
}

void busyTests() {
  for (int every : {1, 7, 19}) {
    newBoard(464);
    Store s;
    fillThree(s);
    const All before = everything(s.care);
    int turn = 0;
    uint64_t id = 20000;
    // Enough of them to fill files while others are being packed.
    assert(tend(s.care, later, 40, [&] {
      if (++turn % every || id >= 20060) return;
      ++id;
      assert(save(s, {id, 1, words(id, 1500)}));
    }, true));
    finished(before, s, false);
    Store again;
    for (uint64_t one = 20001; one <= id; ++one) assert(again.care.latest(one).present());
    assert(id > 20010 && count(again.files, ".z") >= 3);
  }
}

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
    assert(tend(s.care, later, 1, [&] { ++turns; }, true));
  }
  for (int at = 0; at < turns; ++at) {
    before.restore();
    Store s;
    for (int i = 0; i < at; ++i) s.care.tendSome(later, true);
    assert(s.care.startOver(3));
    assert(s.care.tendSome(later, true) == Tended::Done);
    while (s.care.state() == CareLog::State::Erasing) assert(s.care.eraseSome(nullptr) != CareLog::Erasing::Refused);
    // Only the root and the new log: whatever isn't blank is theirs.
    assert(s.ready() && s.care.entries() == 0 && count(s.files, ".z") == 0 && count(s.files, ".new") == 0);
    size_t left = 0;
    for (size_t block = 0; block < chip.bytes.size(); block += 4096) {
      left += std::any_of(&chip.bytes[block], &chip.bytes[block] + 4096, [](uint8_t b) { return b != 0xFF; });
    }
    assert(left <= 8 && !::onChip(secret) && !::onChip("word"));
    assert(save(s, {9999, 1, "a new start"}) && pack(s.care));
    Store again;
    assert(again.care.latest(9999).present() && again.care.missing() == 0 && again.care.badBytes() == 0);
  }
}

// Full, with room history in the rest: a save comes first, and packing makes room.
void fullTests() {
  newBoard(464);
  Store s;
  fill(s, 40, 1450);
  s.care.widen();
  uint64_t id = 30000;
  while (save(s, {++id, 1, words(id, 4000)})) {
  }
  const uint64_t refused = id;
  const All before = everything(s.care);
  const uint32_t spare = s.files.totalBytes() - s.files.usedBytes();
  // Less than one packed file, so it can't even begin.
  handmade::append(s.files, "room/q202612", Bytes(spare - 5 * 4096, 7));
  uint64_t more = 40000;
  assert(!pack(s.care, 3, [&] {
    if (more < 40020) assert(save(s, {++more, 1, "a save comes first"}, CareLog::Use::Edit));
  }));
  compare(before, everything(s.care));
  assert(more == 40020 && lfs_remove(s.files.fs(), "room/q202612") == 0);
  handmade::append(s.files, "room/q202612", Bytes(s.files.totalBytes() - s.files.usedBytes() - 17 * 4096, 7));
  assert(!save(s, {refused, 1, words(refused, 4000)}));
  assert(pack(s.care) && s.care.usedBytes() < s.care.roomBytes() * 2 / 3);
  assert(save(s, {refused, 1, words(refused, 4000)}));
  Store again;
  compare(before, everything(again.care));
  for (uint64_t one = 40001; one <= more; ++one) assert(again.care.latest(one).present());
  assert(again.care.latest(refused).present());

  // Without the memory, it waits, and saving goes on.
  newBoard(200);
  Store small;
  fillThree(small);
  const All all = everything(small.care);
  heap_caps_most = 100000;
  assert(!pack(small.care, 3) && count(small.files, ".z") == 0 && count(small.files, ".new") == 0);
  assert(save(small, {9999, 1, "still saves"}));
  heap_caps_most = SIZE_MAX;
  assert(pack(small.care) && count(small.files, ".log") == 1);
  compare(all, everything(small.care));
}

// Entries can pack so small that the log's 64 files are used up while most of the flash is free. To a family that has to
// be the same as full flash: they see it coming, new entries stop first, and all that was confirmed is there.
void manyFilesTests() {
  constexpr uint64_t first = 1000;
  const std::string text(7900, 'x');
  newBoard(464);
  Store s;
  uint64_t next = first, warned = 0;
  while (save(s, {next, 1, text})) {
    if (++next % 8 == 0) assert(pack(s.care));  // A file holds eight.
    assert(s.care.usedBytes() <= s.care.roomBytes());
    if (!warned && s.care.usedBytes() > s.care.roomBytes() / 10 * 8) warned = next;
  }
  const int files = count(s.files, ".z") + count(s.files, ".log");
  printf("Out of files: %d of 64 take %lu of %lu KB of flash\n", files, (unsigned long)(s.files.usedBytes() / 1024),
         (unsigned long)(s.files.totalBytes() / 1024));
  assert(files > 60 && s.files.usedBytes() < s.files.totalBytes() / 4);
  // The app says so at 80 %, long before the end.
  assert(warned && (next - warned) * 6 > next - first);
  assert(s.care.usedBytes() + 8 * 4096 > s.care.roomBytes());

  // Refused means nothing of it is there.
  const uint32_t seq = s.care.seq();
  assert(!save(s, {next, 1, text}) && s.care.seq() == seq && s.care.entries() == next - first && !s.care.latest(next).present());
  // Edits go on for a while, and removing for longer.
  uint32_t edits = 0;
  while (save(s, {first, 2 + edits, text}, CareLog::Use::Edit)) ++edits;
  assert(edits >= 4);
  for (uint64_t id = first + 1; id <= first + 4; ++id) {
    assert(save(s, {id, 2, text, kindNote, flagRemoved, start}, CareLog::Use::Removal));
  }

  // A month later their text goes, and the rest stays as it was, for this start and the next.
  const All before = everything(s.care);
  assert(tend(s.care, later, 1, nullptr, true));
  const All after = everything(s.care);
  for (const auto& [at, was] : before) {
    const bool removed = was.id > first && was.id <= first + 4;
    assert(after.at(at).id == was.id && textLeft(after.at(at)) == !removed && (removed || after.at(at).bytes == was.bytes));
  }
  for (uint64_t id = first + 1; id <= first + 4; ++id) assert(s.care.latest(id).rev() == 3 && s.care.latest(id).removed());
  Store again;
  assert(again.ready() && again.care.badBytes() == 0 && again.care.missing() == 0 && again.care.seq() == s.care.seq());
  assert(same(after, everything(again.care)) && again.care.usedBytes() == s.care.usedBytes());
  assert(!save(again, {next, 1, text}));
}

// So can the index, if nearly all entries are bare taps. Were it to double once more, there'd be no memory for it beside
// the files, and at the next start nothing could be read.
void manyEntriesTests() {
  newBoard(464);
  heap_caps_most = 65536 * 24;  // The larger half of the index, on a computer
  Store s;
  uint64_t next = 1000;
  const auto fifty = [&](CareLog::Use use) {
    const uint64_t first = next;
    while (next < first + 50 && s.care.stage(entry({next, 1, "", kindBottle}), start, use)) ++next;
    assert(s.care.commit() == CareLog::Saved::Yes);
    return next == first + 50;
  };
  while (fifty(CareLog::Use::New)) {
    if (next % 1000 == 0) assert(pack(s.care));  // A file holds more.
  }
  const int files = count(s.files, ".z") + count(s.files, ".log");
  printf("Out of index: %lu entries in %d files\n", (unsigned long)s.care.entries(), files);
  assert(s.care.entries() > 60000 && files < 50 && !s.care.shortOfFlash());
  assert(s.care.usedBytes() == s.care.roomBytes());
  // Edits and removals take none of it.
  for (uint64_t id = 1000; id < 3000; id += 2) {
    assert(save(s, {id, 2, "", kindBottle}, CareLog::Use::Edit));
    assert(save(s, {id + 1, 2, "", kindBottle, flagRemoved, start}, CareLog::Use::Removal));
  }
  while (fifty(CareLog::Use::Removal)) {  // As a backup may
  }
  assert(s.care.entries() > 65000);
  Store again;
  assert(again.ready() && again.care.missing() == 0 && again.care.usedBytes() == s.care.usedBytes());
  assert(again.care.entries() == s.care.entries() && again.care.seq() == s.care.seq());
  heap_caps_most = SIZE_MAX;
}

// What can't be made smaller stays as it is.
void tightTests() {
  newBoard(200);
  Store s;
  for (uint64_t id = 1; id < 60; ++id) {
    std::string noise;
    uint32_t x = uint32_t(id) * 2654435761u;
    while (noise.size() < 2500) {
      x ^= x << 13, x ^= x >> 17, x ^= x << 5;
      noise += char(x >> 11);
    }
    assert(save(s, {id, 1, noise}));
  }
  const Kept before;
  assert(pack(s.care) && count(s.files, ".z") == 0 && chip.bytes == before.bytes);
}

// Damage in a packed file. What can still be read is right, new seqs are above all old ones, and the text
// that has to go still goes.
void damageTests() {
  newBoard(200);
  uint32_t seq;
  All all;
  {
    Store s;
    fillThree(s);
    assert(pack(s.care));
    all = everything(s.care);
    seq = s.care.seq();
  }
  const Kept sound;
  const char* name = "care/00002.z";
  auto damage = [&](size_t at, uint8_t with) {
    sound.restore();
    Flash files;
    files.begin();
    Bytes file = readFile(files, name);
    file[at < file.size() ? at : file.size() - 1] ^= with;
    writeFile(files, name, file);
  };
  size_t least = all.size();
  for (size_t at : {0, 5, 9, 13, 16, 20, 40, 100, 1000, 5000, 9000, 15000, 20000, 22000}) {
    for (uint8_t with : {0x01, 0x10, 0xFF}) {
      damage(at, with);
      Store s;
      assert(s.ready() && s.care.readOnly() == CareLog::ReadOnly::No && s.care.seq() >= seq);
      const All left = everything(s.care);
      for (const auto& [seq, is] : left) assert(all.at(seq).id == is.id && all.at(seq).bytes == is.bytes);
      if (at < packed::headerBytes) assert(left.size() == all.size());
      assert(s.care.badBytes() > 0 || left.size() == all.size());
      least = std::min(least, left.size());
      assert(save(s, {9999, 1, "after it"}) && s.care.seq() > seq);
      const All before = everything(s.care);
      assert(tend(s.care, later, 1, nullptr, true) && compare(before, everything(s.care)) == 0);
      Store again;
      assert(again.ready() && again.care.latest(9999).present() && again.care.seq() >= s.care.seq());
      const All after = everything(s.care), is = everything(again.care);
      assert(same(after, is));
    }
  }
  assert(least < all.size() && least > all.size() / 2);  // Only that file's

  // The newest packed file with nothing after it: the mark still says how far the seqs had gone.
  sound.restore();
  {
    Flash files;
    files.begin();
    lfs_dir_t dir;
    lfs_info info;
    char last[40] = "";
    lfs_dir_open(files.fs(), &dir, "care");
    while (lfs_dir_read(files.fs(), &dir, &info) > 0) if (strstr(info.name, ".log")) snprintf(last, sizeof last, "care/%.20s", info.name);
    lfs_dir_close(files.fs(), &dir);
    assert(lfs_remove(files.fs(), last) == 0);
  }
  {
    Store s;
    assert(s.ready() && s.care.missing() > 0 && s.care.seq() >= seq);
    assert(save(s, {9999, 1, "after it"}) && s.care.seq() > seq && count(s.files, ".log") == 1);
    Store again;
    assert(again.care.latest(9999).present());
  }

  // A block that can't be read, or a file by newer firmware: what's there can be read, and nothing is written.
  sound.restore();
  const std::string mark = [&] {
    Flash files;
    files.begin();
    return marksOf(readFile(files, name))[1];
  }();
  const auto block = std::search(chip.bytes.begin(), chip.bytes.end(), mark.begin(), mark.end(),
                                 [](uint8_t a, char b) { return a == uint8_t(b); });
  chip.failReads = {size_t(block - chip.bytes.begin())};
  {
    Store s;
    assert(s.ready() && s.care.readOnly() == CareLog::ReadOnly::Unreadable && s.care.lostFiles() == 1);
    const All left = everything(s.care);
    for (const auto& [seq, is] : left) assert(all.at(seq).bytes == is.bytes);
    assert(left.size() > all.size() / 2 && !save(s, {9999, 1, "no"}) && s.care.seq() >= seq);
    assert(tend(s.care, later, 1, nullptr, true));
  }
  sound.restore();
  {
    Flash files;
    files.begin();
    Bytes file = readFile(files, name);
    file[4] = packed::formatVersion + 1;
    const uint32_t sum = crc32(file.data(), 12);
    for (int i = 0; i < 4; ++i) file[size_t(12 + i)] = uint8_t(sum >> (8 * i));
    writeFile(files, name, file);
  }
  Store s;
  assert(s.ready() && s.care.readOnly() == CareLog::ReadOnly::Newer && !save(s, {9999, 1, "no"}) && s.care.seq() == seq);
}

// Two years at 40 entries a day, with room history beside them, and an entry removed every other day.
void yearsTests() {
  constexpr uint32_t days = 730, perDay = 40;
  board::blank();
  board::nvsOnChip = true;
  Store s;
  RoomHistory room(s.files);
  assert(room.begin(0));
  uint32_t x = 1;
  auto roll = [&](uint32_t below) {
    x ^= x << 13, x ^= x >> 17, x ^= x << 5;
    return x % below;
  };
  const char* things[] = {"slept badly", "a little sick after it", "very happy today", "asked for more", "new cream, twice a day",
                          "woke at the door", "with grandpa", "warm forehead", "left side hurts", "went for a walk"};
  std::vector<uint64_t> ids;
  std::map<uint64_t, uint32_t> removed;  // When
  long worst = 0;
  uint32_t most = 0;
  for (uint32_t d = 0; d < days; ++d) {
    const uint32_t utc = start + d * day, ms = d * day * 1000;
    TimeKeeper time;
    time.offer(TimeQuality::Clock, utc, ms);
    for (uint32_t i = 0; i < perDay; ++i) {
      for (uint32_t m = i * 36; m < (i + 1) * 36; ++m) {
        Readings now;
        const uint32_t at = ms + m * 60000;
        now.co2 = {float(500 + roll(900)), Quality::Good, at};
        now.temperature = {20 + float(roll(40)) / 10, Quality::Good, at};
        now.humidity = {40 + float(roll(200)) / 10, Quality::Good, at};
        room.sample(now, time, at);
        if (m % 60 == 59) assert(room.flush(time, at, false));
      }
      while (room.trim()) {
      }
      const uint32_t at = utc + i * 36 * 60;
      const bool removes = i == 7 && d % 2 && d > 3;
      const uint64_t id = removes ? ids[ids.size() - 50] : uint64_t(roll(UINT32_MAX)) << 32 | roll(UINT32_MAX);
      draft.clear();
      if (removes) {
        assert(draft.copy(s.care.latest(id)));
        draft.flags |= flagRemoved;
        draft.set(fieldRev, 2);
        draft.set(fieldRemovedAt, at);
        draft.set(fieldEditedBy, 1);
        removed[id] = at;
      } else {
        draft.kind = uint8_t(1 + roll(8));
        draft.id = id;
        draft.at = at;
        draft.zone = 4;
        draft.by = uint8_t(1 + roll(3));
        draft.phone = 1 + roll(4);
        draft.set(fieldRev, 1);
        draft.set(fieldLength, 60 * (1 + roll(90)));
        draft.set(fieldChildren, 1);
        draft.set(fieldLoggedOffset, 60 * roll(100));
        draft.set(fieldTimeQuality, 3);
        draft.set(16, 100 * roll(12));
        draft.set(17, roll(5));
        // A longer note than most write, to come to the 74 bytes an entry that the plan counts with
        const std::string note = std::string(things[roll(10)]) + ", " + things[roll(10)] + (d % 9 ? "" : " " + std::to_string(id));
        draft.set(fieldNote, note.data(), note.size());
        ids.push_back(id);
      }
      assert(s.care.stage(draft, at) && s.care.commit() == CareLog::Saved::Yes);
    }
    const long before = chip.operations;
    assert(tend(s.care, utc + day, 1, nullptr, true));
    worst = std::max(worst, chip.operations - before);
    most = std::max(most, s.files.usedBytes());
  }
  Store again;
  assert(again.ready() && again.care.entries() == ids.size() && again.care.seq() == s.care.seq() && again.care.badBytes() == 0);
  assert(same(everything(s.care), everything(again.care)));
  uint32_t dropped = 0;
  size_t bytes = 0;
  again.care.changes(0, [&](uint32_t, const Record& record, bool) {
    const auto found = removed.find(record.id());
    const bool due = found != removed.end() && found->second + CareLog::textKeptSeconds <= start + days * day;
    Field field;
    assert(due == !record.find(fieldNote, field));
    dropped += due;
    return true;
  });
  for (const auto& [seq, version] : everything(again.care)) {
    Bytes frame = version.bytes;
    bytes += Record::size(frame.data());
  }
  assert(dropped > 900);
  printf("Two years: %zu entries of %zu bytes, in %d files and %lu KB of %lu; %lu KB of flash used at most with room history; %ld operations on the busiest day\n",
         ids.size(), bytes / again.care.seq(), count(again.files, ".z") + count(again.files, ".log"),
         (unsigned long)(again.care.usedBytes() / 1024), (unsigned long)(again.care.roomBytes() / 1024), (unsigned long)(most / 1024), worst);
}

}  // namespace

int main() {
  streamTests();
  basicTests();
  cutTests();
  refusedTests();
  busyTests();
  startOverTests();
  fullTests();
  manyFilesTests();
  manyEntriesTests();
  tightTests();
  damageTests();
  yearsTests();
  printf("Pack tests passed\n");
}
