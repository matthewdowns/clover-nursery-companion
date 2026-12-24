// The family's log: every version of every entry, in the order they were saved, in segment files of
// just under 64 KB, mirrored in PSRAM with an index of each entry's latest version. Nothing is ever
// changed in place, so the last sound version of an ID is the entry, and a power cut loses only what
// was never confirmed. Only the text of an entry removed long ago is ever taken out, by writing its
// files again (CareLogTend.cpp).
//
// A file is `<number>.log`, or `<number>.z` once it's packed (Packed.h). If both are there, they hold the
// same, and the first counts.
//
// Phones ask for what changed after a seq, so seq never goes down: not when a file's header is
// damaged, and not when the newest records are. littlefs can fall back to an older state of a folder
// without a word, so the store's ID and the last confirmed seq are also kept in the `settings`
// partition. That shows what is missing.
//
// Starting over leaves a mark there too, before anything is erased. While it says so, the old records
// are nobody's: a start that finds it goes on erasing, whatever state it finds flash in.
//
// The loop never takes lock(). It may call state(), readOnly(), seq(), storeId(), entries(),
// badBytes(), lostFiles(), missing(), usedBytes() and roomBytes().
#pragma once
#include <stdint.h>
#include <atomic>
#include <functional>
#include <mutex>
#include "Flash.h"
#include "Packed.h"
#include "Record.h"

namespace clover {

class CareLog {
 public:
  enum class State : uint8_t { Loading, Ready, Failed, Erasing };
  enum class Saved : uint8_t { Yes, Full, No };
  // Why nothing can be saved: newer firmware wrote some of it, or a file couldn't be read. What did
  // load can still be read and downloaded.
  enum class ReadOnly : uint8_t { No, Newer, Unreadable };
  // How close to full a save may go, in blocks left over. Removing must work on a Clover that's too
  // full to log, and the last 64 KB are for rewriting a file. A notice says that a removed entry's text
  // is gone, which makes room.
  enum class Use : uint8_t { New = 32, Edit = 24, Removal = 17, Notice = 16 };
  static constexpr uint32_t fileMax = 65536;
  // A file this long fills its 16 blocks exactly: littlefs keeps 104 bytes of pointers in them.
  static constexpr uint32_t segmentBytes = fileMax - 104;
  static constexpr uint32_t loadBytes = 4096;  // Read in one turn while loading
  static constexpr uint8_t kindSegment = 0;    // Two of these start each file, in case one is damaged.
  static constexpr uint32_t formatVersion = 1;
  // Whether full files are packed, once this firmware has passed its trial. Until then Clover may go back to the one
  // before, which must be able to read the log.
  static constexpr bool writesPacked = true;
  static constexpr uint32_t textKeptSeconds = 30 * 24 * 60 * 60;  // After an entry is removed

  explicit CareLog(Flash& flash) : flash_(flash) {}
  ~CareLog();
  CareLog(const CareLog&) = delete;
  // Finds the files. Then loadSome() reads them a piece at a time, until state() isn't Loading.
  void begin(uint32_t (*random)());
  void loadSome();
  // Erases storage that can't be read, once a person has asked, before a restart. It's tried once more
  // first, because a passing fault mustn't cost a family its records. On the store task. Needs lock().
  enum class Erased : uint8_t { Yes, No, Readable };
  Erased erase();

  // A parent starts over, with this phone the only one that stays. Forgets everything in memory at
  // once, and promises flash the rest. False if that couldn't be stored: then nothing has changed.
  // Only while Ready. Needs lock().
  bool startOver(uint32_t phone);
  // The next piece of it, while Erasing, on the store task. forgetPhones(phone) stores that the others
  // are gone, and is asked until it's true. After Refused, wait before the next. Needs lock().
  enum class Erasing : uint8_t { Looked, Erased, Refused, Done };
  Erasing eraseSome(const std::function<bool(uint32_t phone)>& forgetPhones);
  uint32_t keptPhone() const { return over_.phone; }
  // The store that was erased to make this one, or 0 if this Clover was new.
  uint64_t previousStoreId() const { return storeId_ && storeId_ == over_.to ? over_.from : 0; }

  // The next piece of the daily work on the log's files, on the store task: see CareLogTend.cpp. utc is 0
  // while the time can't be trusted: then no entry's text becomes due, but what was begun is finished.
  // pack: full files may be packed. Files that are packed already stay so either way.
  // Worked: it wrote or erased, so rest a little longer. Refused: flash or memory said no, so wait. It
  // begins again by itself. Needs lock().
  enum class Tended : uint8_t { Looked, Worked, Refused, Done };
  Tended tendSome(uint32_t utc, bool pack = false);

  std::mutex& lock() { return lock_; }
  State state() const { return state_; }
  uint32_t seq() const { return seq_; }  // The last confirmed one
  uint64_t storeId() const { return storeId_; }
  uint32_t entries() const { return entries_; }
  ReadOnly readOnly() const { return readOnly_; }
  uint32_t badBytes() const { return bad_; }  // Skipped while loading: torn or damaged records
  uint32_t lostFiles() const { return lost_; }  // Files that couldn't be read
  uint32_t missing() const { return missing_; }  // Confirmed versions that are in no file, as far as can be told
  // How much of its flash the log uses, and how much it may before new entries are refused. Its files or its index can
  // run out before flash does: then used is the log's share of those.
  uint32_t usedBytes() const { return used_; }
  uint32_t roomBytes() const { return (mostBlocks() - uint32_t(Use::New)) * blockBytes; }
  // Whether it's nearly out of flash, and so more of it would help. Needs lock().
  bool shortOfFlash() const { return flashBlocks() * 10 >= (mostBlocks() - uint32_t(Use::New)) * 9; }
  // Gives family records the space that room history no longer uses. Needs lock().
  void widen();

  Record latest(uint64_t id) const;                 // Sees what is staged
  Record version(uint64_t id, uint32_t rev) const;  // So does this. It reads the whole log, so only when it must

  // Puts a version after the last one, in memory only. commit() then saves all of them, and until it
  // has, changes() and all() don't show them. Returns the seq it will have, or 0 if there's no room.
  uint32_t stage(const Draft& draft, uint32_t utc, Use use = Use::New);
  uint32_t stagedBytes() const;
  // After anything but Yes, what was staged is dropped, except that the part of it in an earlier file
  // may have been saved. Sending the same again is safe.
  Saved commit();

  // Every version after `since`, oldest first: take(seq, record, isLatest) returns false to stop.
  template <typename Take>
  void changes(uint32_t since, Take take) const {
    for (uint32_t s = 0; s < segmentCount_; ++s) {
      const Segment& segment = segments_[s];
      if (s + 1 < segmentCount_ && segments_[s + 1].firstSeq <= since + 1) continue;
      for (uint32_t i = 0; i < segment.saved;) {
        const uint8_t* at = segment.bytes + i;
        const Record record(at);
        const uint32_t seq = segment.firstSeq + record.seqStep();
        i += uint32_t(Record::size(at));
        if (record.kind() == kindSegment || seq <= since) continue;
        const Slot* slot = find(record.id());
        if (!take(seq, record, slot && slot->record == at)) return;
      }
    }
  }
  // The latest version of every entry, in the order the entries first appeared.
  template <typename Take>
  void all(Take take) const {
    for (uint32_t i = 0; i < entries_; ++i) take(slots_[i].seq, Record(slots_[i].record));
  }

 private:
  static constexpr uint32_t blockBytes = 4096;
  static constexpr const char* markSpace = "log";  // In the `settings` partition
  static constexpr const char* markKey = "mark";
  static constexpr const char* sweepKey = "sweep";
  // Of the partition's 464 blocks. The rest is for room history and littlefs itself.
  static constexpr uint32_t careShare = 344;
  static constexpr uint32_t wideShare = 430;
  static constexpr uint32_t wholeShare = 464;
  static constexpr uint32_t leastRecord = 24;
  static constexpr uint32_t maxSegments = 64;
  static constexpr uint32_t maxEntries = 65536;  // The index can only double, and that wouldn't fit beside 64 files.
  // The mirror holds sound records only, one after another.
  struct Segment {
    uint8_t* bytes = nullptr;
    uint32_t number = 0;
    uint32_t firstSeq = 0;
    uint32_t saved = 0;   // On flash
    uint32_t staged = 0;  // In memory: at least `saved`
    bool closed = false;  // Nothing more goes in: the file has bad bytes, or is packed.
    uint32_t packed = 0;  // Its size on flash, if it's packed
    bool tight = false;   // Packing it saves no block.
  };
  struct Slot {
    uint64_t id;
    const uint8_t* record;
    uint32_t seq;
  };

  // What the `settings` partition remembers of the log
  struct Mark {
    uint64_t storeId = 0;
    uint32_t seq = 0;  // The last confirmed one, or a little less if that couldn't be stored
  };

  // What it remembers of starting over
  struct Over {
    bool erasing = false;  // Until the last step
    uint64_t from = 0;     // The store erased
    uint64_t to = 0;       // The one after it. Chosen first, so every step can be done again.
    uint32_t phone = 0;    // The one that stays
  };
  enum class Step : uint8_t { Wipe, Renew, Phones, Finish };

  // Where the daily work is. Its large parts are in PSRAM, and only while it runs.
  enum class Chore : uint8_t { Begin, Pairs, Notices, Look, Pack, Squeeze, Check, Write, Compare, Swap, Drop, Sweep };
  struct Job {
    Chore at = Chore::Begin;
    bool due = false;    // Some text has to go.
    bool sweep = false;  // As the `settings` partition remembers it: free blocks may hold such text.
    bool doubt = false;  // The new file may have taken the old one's place already.
    bool pack = false;   // Full files may be packed.
    bool packed = false;        // The new file is.
    uint32_t segment = 0;       // The one being looked at. Look and Pack go down from here.
    uint32_t saved = 0;         // How much of it the image was made from
    uint8_t* image = nullptr;   // Its records without the text, or nullptr if they stay as they are
    uint32_t imageSize = 0;
    packed::Packer packer;      // Holds the new file, if that's packed
    packed::Unpacker unpacker;
    uint8_t* check = nullptr;   // What the new file unpacks to
    uint32_t done = 0;          // How much of the new file is written, or read back
    uint32_t block = 0;         // Of the new file: the next to write
    uint8_t redone = 0;         // Files begun again because of saves
    Draft* draft = nullptr;
    const uint8_t* file() const { return packed ? packer.file : image; }
    uint32_t size() const { return packed ? packer.size : imageSize; }
    void drop();  // The new file, in memory
    void end();
  };

  static Over readOver();
  static bool writeOver(const Over& over);
  void clear();
  bool startStore(uint64_t id);
  static void nameOf(uint32_t number, const char* end, char (&out)[32]);
  static uint32_t writeHeader(Draft& draft, uint32_t utc, uint64_t storeId, uint32_t firstSeq, uint8_t* out);
  static bool readSweep();
  static bool writeSweep(bool due);
  Tended refuse();
  Tended tendBegin();
  Tended tendPairs();
  Tended tendNotices(uint32_t utc);
  Tended tendLook();
  Tended tendPack();
  Tended tendSqueeze();
  Tended tendCheck();
  Tended tendWrite();
  Tended tendCompare();
  Tended tendSwap();
  Tended tendDrop();
  bool dropOld();
  bool dropNew();
  bool drops(const Record& record) const;
  bool makeImage(const Segment& segment);
  bool stillSo() const;
  Tended lookAgain();
  bool settleDoubt();
  void adopt();
  static Mark readMark();
  void writeMark();
  int findFiles(uint32_t& low, uint32_t& high);
  void skipTo(uint32_t seq);
  Segment* add(uint32_t number);
  void release(Segment& last);
  bool startSegment(uint32_t utc, uint32_t most);
  bool loadStep();
  bool loadPacked();
  void endFile(bool lost);
  bool parse(Segment& segment, bool whole);
  Saved save(Segment& segment);
  Saved write(Segment& segment);
  bool tidy();
  void dropStaged(uint32_t from);
  bool index(const uint8_t* frame, uint32_t seq);
  const Slot* find(uint64_t id) const;
  bool rehash(uint32_t want);
  static uint32_t blocksOf(uint32_t size) { return (size + (fileMax - segmentBytes) + blockBytes - 1) / blockBytes; }
  uint32_t flashBlocks() const;
  uint32_t blocks(uint32_t staged = 0) const;  // staged: versions, as if each were a new entry
  uint32_t mostBlocks() const;

  Flash& flash_;
  std::mutex lock_;
  std::atomic<State> state_ {State::Loading};
  uint32_t (*random_)() = nullptr;
  Draft* start_ = nullptr;  // For segment headers. Large, so it's made once, in PSRAM.
  Segment segments_[maxSegments];
  uint32_t segmentCount_ = 0;
  uint32_t nextNumber_ = 1;
  uint32_t leftover_ = 0;  // The file a failed save may have changed, or 0
  std::atomic<uint32_t> share_ {careShare};
  Slot* slots_ = nullptr;
  uint32_t* table_ = nullptr;
  uint32_t room_ = 0;  // Slots allocated; the table has twice as many places
  std::atomic<uint32_t> entries_ {0};
  std::atomic<uint32_t> seq_ {0};
  uint32_t nextSeq_ = 1;
  uint64_t storeId_ = 0;
  Mark mark_;
  Over over_;
  Step step_ = Step::Wipe;
  Job job_;
  std::atomic<uint32_t> bad_ {0};
  std::atomic<uint32_t> lost_ {0};
  std::atomic<uint32_t> missing_ {0};
  std::atomic<uint32_t> used_ {0};
  std::atomic<ReadOnly> readOnly_ {ReadOnly::No};

  // While loading
  uint32_t loadNumber_ = 0;
  uint32_t loadLast_ = 0;
  bool loadOpen_ = false;  // The last segment is still being read
  uint32_t loadSize_ = 0;
  uint32_t loadRead_ = 0;
  uint32_t loadParsed_ = 0;
  uint32_t loadBad_ = 0;
  // And of a packed file
  uint8_t* packedFile_ = nullptr;  // While it's read and unpacked
  uint32_t packedSize_ = 0;
  uint32_t packedRead_ = 0;
  bool packedLost_ = false;  // The rest of it couldn't be read.
  packed::Unpacker unpacker_;
};

}  // namespace clover
