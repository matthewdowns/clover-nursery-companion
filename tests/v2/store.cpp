// Host tests for the family's log and the storage under it: the power cut at every flash operation,
// writes that fail while the board stays up, damage, a full Clover, and newer firmware's files.
// tools/v2.py lists the files it needs.
#include <assert.h>
#include <stdio.h>
#include <string.h>
#include <algorithm>
#include <set>
#include "board.h"
#include "handmade.h"
#include "store/CareLog.h"

using namespace clover;
using board::chip;
using handmade::append;
using handmade::record;

namespace {

constexpr uint32_t start = handmade::at;
constexpr uint8_t kindNote = 12;

Draft draft;
char text[8001];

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

const Draft& entry(uint64_t id, size_t size, uint32_t rev = 1) {
  draft.clear();
  draft.kind = kindNote;
  draft.id = id;
  draft.at = start;
  draft.by = 1;
  draft.phone = 1;
  draft.set(fieldRev, rev);
  memset(text, 'a' + int(id % 26), sizeof text);
  draft.set(fieldNote, text, size);
  return draft;
}

bool save(Store& s, uint64_t id, size_t size = 40, uint32_t rev = 1, CareLog::Use use = CareLog::Use::New) {
  return s.care.stage(entry(id, size, rev), start, use) && s.care.commit() == CareLog::Saved::Yes;
}

// Every seq a phone would be given, which must only grow.
std::vector<uint32_t> seqs(const CareLog& care) {
  std::vector<uint32_t> all;
  care.changes(0, [&](uint32_t seq, const Record&, bool) {
    assert(all.empty() || seq > all.back());
    all.push_back(seq);
    return true;
  });
  return all;
}

size_t sizeOf(int batch, int i) { return size_t(40 + (batch * 977 + i * 131) % 1800); }

// Saves `batches` batches of 1 to 4 entries until one fails. Returns the last id that was confirmed.
uint32_t live(Store& s, int batches, uint32_t first) {
  uint32_t id = first, sure = first - 1;
  for (int b = 0; b < batches; ++b) {
    bool ok = true;
    for (int i = 0; i < 1 + b % 4; ++i) ok = s.care.stage(entry(id++, sizeOf(b, i)), start) && ok;
    if (s.care.commit() != CareLog::Saved::Yes || !ok) break;
    sure = id - 1;
  }
  return sure;
}

constexpr uint32_t smallBlocks = 100;
constexpr int batches = 9;
constexpr uint32_t firstNew = 101;  // After those already in the nearly full file

// Everything a board holds without power
struct Kept {
  std::vector<uint8_t> bytes = chip.bytes;
  std::map<std::string, std::string> nvs = board::nvs;

  void restore() const {
    chip.bytes = bytes;
    board::nvs = nvs;
    board::power();
  }
};

// A board whose first file is almost full, so that few saves cross into the next one.
Kept nearlyFull() {
  board::blank(smallBlocks);
  Store s;
  for (uint32_t id = 1; id < 9; ++id) assert(save(s, id, 6900));
  assert(s.ready() && s.care.usedBytes() == 14 * 4096);
  return {};
}

void powerCutTests() {
  const Kept before = nearlyFull();
  board::power();
  uint32_t most;
  {
    Store s;
    most = live(s, batches, firstNew);
    assert(s.care.usedBytes() > 17 * 4096);  // It went on into a second file.
  }
  const long operations = chip.operations;
  long kept = 0;
  for (int torn = 0; torn < 3; ++torn) {
    for (long cut = 0; cut < operations; ++cut) {
      before.restore();
      chip.torn = torn;
      chip.cutAt = cut;
      uint32_t sure, seq;
      {
        Store s;
        sure = live(s, batches, firstNew);
        seq = s.care.seq();
      }
      assert(sure < most || cut > operations - 3);
      board::power();
      Store s;
      assert(s.ready() && s.care.readOnly() == CareLog::ReadOnly::No && s.care.badBytes() == 0);
      assert(s.care.missing() == 0);
      for (uint32_t id = 1; id < 9; ++id) assert(s.care.latest(id).present());
      for (uint32_t id = firstNew; id <= sure; ++id) assert(s.care.latest(id).present());
      assert(s.care.seq() >= seq);
      seqs(s.care);
      kept += s.care.latest(sure + 1).present();  // Saved, but the power went before anyone was told
      // Life goes on, and stays after one more start.
      assert(save(s, 9999));
      Store again;
      assert(again.care.latest(9999).present() && seqs(again.care) == seqs(s.care));
    }
  }
  printf("The power cut at each of %ld flash operations, three ways: nothing confirmed was lost, %ld kept early\n",
         operations, kept);
}

// The very first start: formatting, the folder and the first file.
void firstStartTests() {
  board::blank(smallBlocks);
  {
    Store s;
    assert(s.files.state() == Flash::State::Formatted && s.ready() && save(s, 1));
  }
  const long operations = chip.operations;
  for (int torn = 0; torn < 3; ++torn) {
    for (long cut = 0; cut < operations; ++cut) {
      board::blank(smallBlocks);
      chip.torn = torn;
      chip.cutAt = cut;
      {
        Store s;
        if (s.ready()) save(s, 1);
      }
      board::power();
      Store s;
      assert(s.ready() && save(s, 2));
    }
  }
}

// A write fails, the board stays up and goes on saving.
void failedWriteTests() {
  const Kept before = nearlyFull();
  board::power();
  long operations;
  {
    Store s;
    const long from = chip.operations;
    live(s, batches, firstNew);
    operations = chip.operations - from;
  }
  for (int torn = 0; torn < 3; ++torn) {
    for (long burst : {1L, 40L}) {
      for (long place = 0; place < operations; ++place) {
        before.restore();
        chip.torn = torn;
        Store s;
        chip.failFrom = chip.operations + place;
        chip.failCount = burst;
        std::set<uint32_t> confirmed, refused;
        uint32_t id = firstNew;
        for (int b = 0; b < batches; ++b) {
          std::vector<uint32_t> batch;
          bool ok = true;
          for (int i = 0; i < 1 + b % 4; ++i) {
            ok = s.care.stage(entry(id, sizeOf(b, i)), start) && ok;
            batch.push_back(id++);
          }
          ok = s.care.commit() == CareLog::Saved::Yes && ok;
          (ok ? confirmed : refused).insert(batch.begin(), batch.end());
        }
        assert(!refused.empty() || torn == 2 || burst == 1);
        board::power();
        assert(save(s, 9999));  // Flash works again, and so does Clover, without a restart.
        const std::vector<uint32_t> told = seqs(s.care);
        for (uint32_t sure : confirmed) assert(s.care.latest(sure).present());

        Store again;
        assert(again.ready() && again.care.badBytes() == 0 && again.care.missing() == 0);
        assert(again.care.latest(9999).present());
        for (uint32_t sure : confirmed) assert(again.care.latest(sure).present());
        // A batch that crosses into a new file may be kept in part. What memory says is what flash has.
        for (uint32_t no : refused) assert(again.care.latest(no).present() == s.care.latest(no).present());
        assert(seqs(again.care) == told);
      }
    }
  }
}

void formatTests() {
  // Bytes that aren't a file system are never formatted, wherever they are.
  for (size_t at : {size_t(2 * 4096), size_t(30 * 4096 + 17), size_t(smallBlocks * 4096 - 1)}) {
    board::blank(smallBlocks);
    chip.bytes[at] = 0x7F;
    const std::vector<uint8_t> before = chip.bytes;
    Store s;
    assert(s.files.state() == Flash::State::Damaged && s.care.state() == CareLog::State::Failed);
    assert(!save(s, 1) && chip.operations == 0 && chip.bytes == before);
    assert(s.care.erase() == CareLog::Erased::Yes);  // Only when a person asks
    Store fresh;
    assert(fresh.ready() && fresh.care.erase() == CareLog::Erased::Readable);
  }
  // A store in use whose first blocks are ruined
  board::blank(smallBlocks);
  {
    Store s;
    assert(save(s, 1, 6000));
  }
  memset(chip.bytes.data(), 0, 2 * 4096);
  board::power();
  {
    Store s;
    assert(s.files.state() == Flash::State::Damaged && chip.operations == 0);
    assert(s.care.erase() == CareLog::Erased::Yes);
    Store fresh;  // Nothing of the old log is missed in the new one.
    assert(fresh.ready() && fresh.care.seq() == 0 && fresh.care.missing() == 0 && save(fresh, 1));
  }
  // A fault that passes: erasing looks again first, and finds the records.
  board::power();
  chip.failReads = {0, 4096};
  Store s;
  assert(s.files.state() == Flash::State::Damaged);
  board::power();
  assert(s.care.erase() == CareLog::Erased::Readable);
  Store after;
  assert(after.ready() && after.care.latest(1).present());
}

// Where the last file starts on the chip: its header, twice. littlefs moves a block to add to it and
// leaves the old copy, so there can be more than one.
std::vector<size_t> lastHeaders() {
  std::vector<size_t> found;
  uint32_t newest = 0;
  for (size_t at = 0; at < chip.bytes.size(); at += 4096) {
    const uint8_t* p = chip.bytes.data() + at;
    if (!Record::sound(p, 4096) || Record(p).kind() != CareLog::kindSegment) continue;
    const uint32_t firstSeq = Record(p).value(17);
    if (firstSeq > newest) found.clear();
    if (firstSeq >= newest) found.push_back(at);
    newest = std::max(newest, firstSeq);
  }
  assert(!found.empty());
  return found;
}

void damageTests() {
  nearlyFull();
  uint32_t seq;
  uint64_t storeId;
  {
    Store s;
    live(s, batches, firstNew);
    seq = s.care.seq();
    storeId = s.care.storeId();
  }
  const std::vector<uint8_t> whole = chip.bytes;
  const std::vector<size_t> heads = lastHeaders();
  const size_t headSize = Record::sound(whole.data() + heads[0], 4096);

  // One header damaged: the other does.
  for (size_t head : heads) chip.bytes[head + 10] ^= 1;
  {
    Store s;
    assert(s.ready() && s.care.seq() >= seq && s.care.storeId() == storeId && s.care.badBytes() == headSize);
    assert(s.care.latest(firstNew + 15).present() && save(s, 9999));
    seqs(s.care);
  }
  // Both: the entries stay, and seq doesn't go down, so no phone misses what comes next.
  chip.bytes = whole;
  for (size_t head : heads) {
    chip.bytes[head + 10] ^= 1;
    chip.bytes[head + headSize + 10] ^= 1;
  }
  {
    Store s;
    assert(s.ready() && s.care.seq() >= seq && s.care.storeId() == storeId && s.care.latest(firstNew + 15).present());
    const uint32_t loaded = s.care.seq();
    assert(save(s, 9999) && s.care.seq() == loaded + 1);
    seqs(s.care);
    Store again;
    assert(again.care.latest(9999).present() && again.care.seq() > loaded);
  }
  // The newest record: its seq was given out, so it isn't used again.
  board::blank(smallBlocks);
  {
    Store s;
    for (uint32_t id = 1; id <= 3; ++id) assert(save(s, id, 300));
  }
  int found = 0;
  for (size_t at = 0; at + 1000 < chip.bytes.size(); ++at) {
    if (!Record::sound(chip.bytes.data() + at, 1000) || Record(chip.bytes.data() + at).id() != 3) continue;
    chip.bytes[at + 60] ^= 1;
    ++found;
  }
  assert(found);
  {
    Store s;
    assert(s.ready() && !s.care.latest(3).present() && s.care.latest(2).present() && s.care.badBytes() > 300);
    assert(save(s, 4) && s.care.seq() > 3);
  }
}

// A file that can't be read must not look like entries that never were.
void unreadableTests() {
  nearlyFull();
  {
    Store s;
    live(s, batches, firstNew);
  }
  board::power();
  for (size_t head : lastHeaders()) chip.failReads.push_back(head + 300);
  Store s;
  assert(s.ready() && s.care.readOnly() == CareLog::ReadOnly::Unreadable && s.care.lostFiles() == 1);
  assert(s.care.latest(1).present() && !save(s, 9999));
  board::power();
  Store again;
  assert(again.care.readOnly() == CareLog::ReadOnly::No && save(again, 9999));
}

void newerFormatTests() {
  board::blank(smallBlocks);
  {
    Store s;
    assert(save(s, 1));
    append(s.files, "care/00002.log", record(0, s.care.storeId(), 0, {16, CareLog::formatVersion + 1, 17, 2}));
    append(s.files, "care/00002.log", record(kindNote, 2, 0, {fieldRev, 1}));
  }
  board::power();
  Store s;
  assert(s.ready() && s.care.readOnly() == CareLog::ReadOnly::Newer);
  assert(s.care.latest(1).present() && s.care.latest(2).present() && s.care.seq() == 2);
  assert(!save(s, 3) && chip.operations == 0);
}

void recordTests() {
  uint8_t bytes[300];
  // Phone numbers use as many bytes as they need, so there's one for every phone there will ever be.
  for (uint32_t phone : {1u, 127u, 128u, 255u, 256u, 70000u, UINT32_MAX}) {
    draft.clear();
    draft.kind = kindNote;
    draft.id = 0x0123456789ABCDEFull;
    draft.at = start;
    draft.zone = -24;
    draft.by = 31;
    draft.phone = phone;
    draft.set(fieldEditedPhone, phone);
    const size_t size = draft.encode(300, bytes, sizeof bytes);
    assert(size && Record::sound(bytes, sizeof bytes) == size && Record::size(bytes) == size);
    const Record r(bytes);
    assert(r.phone() == phone && r.value(fieldEditedPhone) == phone && r.seqStep() == 300);
    assert(r.id() == draft.id && r.at() == start && r.zone() == -24 && r.by() == 31 && r.readable());
    for (size_t at = 0; at < size; ++at) {  // Any one bit wrong, or the end missing
      bytes[at] ^= 0x10;
      assert(!Record::sound(bytes, sizeof bytes));
      bytes[at] ^= 0x10;
      assert(!Record::sound(bytes, at));
    }
  }
  // The format's limits. What breaks them can be read past, but never copied, which would lose some of it.
  std::vector<uint64_t> many, fits;
  for (uint64_t n = 1; n <= maxFields + 1u; ++n) {
    many.insert(many.end(), {n, n});
    if (n <= maxFields) fits.insert(fits.end(), {n, n});
  }
  struct {
    std::vector<uint64_t> fields;
    bool fine;
  } const cases[] = {{fits, true},   {many, false},           {{16, UINT32_MAX}, true}, {{16, 1ull << 32}, false},
                     {{127, 5}, true}, {{128, 5}, false},     {{200, 5}, false},        {{16, 1, 16, 2}, false},
                     {{0, 1}, false}};
  for (const auto& one : cases) {
    const std::vector<uint8_t> made = record(kindNote, 1, 0, one.fields);
    assert(Record::sound(made.data(), made.size()) == made.size());
    assert(Record(made.data()).readable() == one.fine && draft.copy(Record(made.data())) == one.fine);
  }
  // Texts replaced again and again don't use the room up.
  draft.clear();
  for (int i = 0; i < 100; ++i) assert(draft.set(fieldNote, text, 4000) && draft.set(17, text, 4000));
  assert(!draft.set(18, text, 4000) && draft.find(fieldNote)->value == 4000);
}

void fullTests() {
  board::blank();
  Store s;
  uint32_t id = 1;
  while (s.care.stage(entry(id, 7900), start)) {
    assert(s.care.commit() == CareLog::Saved::Yes);
    ++id;
  }
  assert(id > 100 && s.care.usedBytes() <= s.care.roomBytes() && s.care.usedBytes() + 3 * 4096 > s.care.roomBytes());
  // Too full to log, but every entry can still be edited or removed, and it all survives.
  for (uint32_t one = 1; one <= 100; ++one) assert(save(s, one, 40, 2, CareLog::Use::Edit));
  uint32_t edits = 0;
  while (s.care.stage(entry(1, 7900, 3), start, CareLog::Use::Edit)) {
    assert(s.care.commit() == CareLog::Saved::Yes);
    ++edits;
  }
  assert(edits);
  for (uint32_t one = 1; one <= 100; ++one) assert(save(s, one, 40, 4, CareLog::Use::Removal));
  assert(s.files.usedBytes() < s.files.totalBytes() - 64 * 1024);
  {
    Store again;
    assert(again.care.latest(100).rev() == 4 && again.care.latest(id - 1).present() && !again.care.latest(id).present());
    assert(seqs(again.care) == seqs(s.care) && !again.care.stage(entry(id, 7900), start));
  }
  // Room history gave up its space.
  s.care.widen();
  assert(save(s, id, 7900));
}

// Nothing shows a phone what isn't saved, and seq while loading is never one that could be passed on.
void stagedTests() {
  board::blank(smallBlocks);
  Store s;
  assert(save(s, 1));
  assert(s.care.stage(entry(2, 40), start) == 2 && s.care.latest(2).present());
  assert(s.care.seq() == 1 && seqs(s.care).size() == 1 && s.care.entries() == 1);
  assert(s.care.commit() == CareLog::Saved::Yes && s.care.seq() == 2 && s.care.entries() == 2);
  assert(save(s, 1, 80, 2) && s.care.entries() == 2);
  assert(s.care.version(1, 1).value(fieldNote) == 40 && s.care.version(1, 2).value(fieldNote) == 80);
  assert(!s.care.version(1, 3).present());
  int latest = 0;
  s.care.changes(0, [&](uint32_t, const Record&, bool isLatest) { return latest += isLatest, true; });
  assert(latest == 2);

  const uint64_t storeId = s.care.storeId();
  Flash files;
  files.begin();
  CareLog loading(files);
  loading.begin(board::random);
  assert(loading.state() == CareLog::State::Loading && !loading.stage(entry(3, 40), start));
  uint32_t last = 0;
  while (loading.state() == CareLog::State::Loading) {
    loading.loadSome();
    assert(loading.seq() >= last);
    last = loading.seq();
  }
  assert(last == 3 && loading.storeId() == storeId);
}

// A new Clover's name is on flash before anyone is told it.
void storeIdTests() {
  board::blank(smallBlocks);
  uint64_t first;
  {
    Store s;
    first = s.care.storeId();
  }
  Store s;
  assert(first && s.care.storeId() == first && s.care.entries() == 0);
}

// littlefs drops back to the older half of a folder's two blocks if the newer one is damaged, and says
// nothing. One bit is turned over in every used byte of both, for the root folder and for the log's.
void folderTests() {
  constexpr uint32_t entries = 60;
  board::blank(smallBlocks);
  lfs_block_t care[2];
  uint64_t storeId;
  {
    Store s;
    for (uint32_t id = 1; id <= entries; ++id) assert(save(s, id, 100 + id));
    storeId = s.care.storeId();
    lfs_dir_t dir;
    assert(lfs_dir_open(s.files.fs(), &dir, "care") == 0);
    care[0] = dir.m.pair[0];
    care[1] = dir.m.pair[1];
    lfs_dir_close(s.files.fs(), &dir);
  }
  const Kept whole;
  int flips = 0, short_ = 0;
  for (lfs_block_t block : {lfs_block_t(0), lfs_block_t(1), care[0], care[1]}) {
    for (size_t at = block * 4096; at < (block + 1) * 4096; ++at) {
      if (whole.bytes[at] == 0xFF) continue;
      whole.restore();
      chip.bytes[at] ^= 1 << (at % 8);
      ++flips;
      uint32_t missing;
      {
        Store s;
        assert(s.ready() && s.care.storeId() == storeId && s.care.seq() == entries);
        missing = s.care.missing();
        assert(s.care.entries() + missing == entries);
        assert(block > 1 || !missing);  // Both halves of the root folder hold the log's folder.
        assert(save(s, 9999) && s.care.seq() == entries + 1);
      }
      // What is missing is still known after a save and a restart, and isn't counted twice.
      Store again;
      assert(again.care.missing() == missing && again.care.latest(9999).present());
      assert(seqs(again.care).back() == entries + 1);
      short_ += missing > 0;
    }
  }
  assert(short_);
  printf("A bit damaged in each of %d bytes of two folders: %d lost the newest entries, and every one showed\n",
         flips, short_);
}

// The log's files gone altogether: not a new Clover, and nothing is written over what may be left.
void vanishedTests() {
  board::blank(smallBlocks);
  {
    Store s;
    assert(save(s, 1));
    assert(lfs_remove(s.files.fs(), "care/00001.log") == 0);
  }
  board::power();
  const std::vector<uint8_t> before = chip.bytes;
  {
    Store s;
    assert(s.files.state() == Flash::State::Damaged && s.care.state() == CareLog::State::Failed);
    assert(!save(s, 2) && chip.operations == 0 && chip.bytes == before);
    assert(s.care.erase() == CareLog::Erased::Yes);
  }
  Store s;
  assert(s.ready() && s.care.seq() == 0 && s.care.missing() == 0 && save(s, 2));
}

// A damaged link between two blocks of a file: saving would fail for good, because every save looks
// for free space in all of them. In room history, that file goes. In the log, Clover says so.
void pointerTests() {
  for (const char* name : {"room/x.bin", "care/00001.log"}) {
    board::blank(smallBlocks);
    {
      Store s;
      for (uint32_t id = 1; id <= 6; ++id) assert(save(s, id, 6000));
      append(s.files, "room/x.bin", handmade::Bytes(30000, 7));
      append(s.files, "room/y.bin", handmade::Bytes(30000, 7));
      uint8_t cache[512];
      lfs_file_config config = {};
      config.buffer = cache;
      lfs_file_t file;
      assert(lfs_file_opencfg(s.files.fs(), &file, name, LFS_O_RDONLY, &config) == 0);
      chip.bytes[file.ctz.head * 4096 + 3] ^= 0x40;  // Its last block now points past the end of the chip.
      lfs_file_close(s.files.fs(), &file);
    }
    board::power();
    Store s;
    lfs_info info;
    const bool room = name[0] == 'r';
    assert(s.ready() && (s.care.readOnly() == CareLog::ReadOnly::No) == room && save(s, 9999, 3000) == room);
    assert(lfs_stat(s.files.fs(), "room/x.bin", &info) == (room ? LFS_ERR_NOENT : 0));
    assert(lfs_stat(s.files.fs(), "room/y.bin", &info) == 0);
  }
}

// A file longer than this firmware writes, though not longer than it reads, is never added to.
void longFileTests() {
  board::blank(smallBlocks);
  {
    Store s;
    assert(save(s, 1));
    lfs_info info;
    assert(lfs_stat(s.files.fs(), "care/00001.log", &info) == 0);
    uint32_t size = info.size;
    for (uint32_t step = 1;; ++step) {
      const handmade::Bytes one = record(kindNote, 1000 + step, step, {fieldRev, 1});
      if (size + one.size() > CareLog::fileMax) break;
      append(s.files, "care/00001.log", one);
      size += uint32_t(one.size());
    }
    assert(size > CareLog::segmentBytes);
  }
  Store s;
  assert(s.ready() && s.care.badBytes() == 0 && save(s, 2, 4000));
  Store again;
  assert(again.care.latest(2).present() && again.care.missing() == 0);
}

}  // namespace

int main() {
  recordTests();
  stagedTests();
  storeIdTests();
  formatTests();
  firstStartTests();
  powerCutTests();
  failedWriteTests();
  damageTests();
  unreadableTests();
  folderTests();
  vanishedTests();
  pointerTests();
  longFileTests();
  newerFormatTests();
  fullTests();
  puts("v2 store tests passed");
}
