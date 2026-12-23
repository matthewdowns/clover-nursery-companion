// The task that looks after storage, so the main loop never does: loads the family's log, saves room
// history and the VOC index's state, saves what's waiting before a planned restart, follows which side a
// running feed is on, erases the text of entries removed long ago, packs full files, and erases everything when a parent
// starts over, or when it can't be read and someone types `storage format`.
#pragma once
#include <stdint.h>
#include <atomic>
#include <functional>
#include "../core/StateStore.h"
#include "CareLog.h"
#include "RoomHistory.h"

namespace clover {

class StoreTask {
 public:
  static constexpr uint32_t stackBytes = 10240;  // The packing code in the chip's ROM takes 6.4 KB of it.
  static constexpr uint32_t idleMs = 250;
  static constexpr uint32_t measureEveryMs = 60UL * 60 * 1000;
  static constexpr uint32_t retryMs = 60000;  // After flash refused room history, or an erase
  static constexpr uint32_t tendEveryMs = 24UL * 60 * 60 * 1000;  // The daily work on the log's files
  static constexpr uint8_t tendTries = 5;                         // Then it waits until the next day.
  static constexpr uint32_t feedEveryMs = 60000;
  static constexpr uint32_t feedMostSeconds = 2 * 60 * 60;  // A side open for longer was forgotten.

  StoreTask(CareLog& care, RoomHistory& room, Flash& flash, StateStore& state)
      : care_(care), room_(room), flash_(flash), state_(state) {}

  bool start();
  // This firmware has passed its trial, so Clover won't go back by itself to the one before.
  void firmwareKept() { kept_ = true; }
  // One piece of work. Returns how long to rest before the next.
  uint32_t turn(uint32_t now);

  // Who stores, when Clover starts over, that every phone but this one is gone. Before start().
  void onStartOver(std::function<bool(uint32_t phone)> forgetPhones) { forgetPhones_ = std::move(forgetPhones); }

  // Before a planned restart: saves what's waiting. An erase goes on after it. The loop restarts once saved() is true, or after
  // a few seconds without it.
  void saveAll() { saveAll_ = true; }
  bool saved() const { return saved_; }

  // The console's `storage format`: CareLog::erase() takes locks that the main loop may not. So the loop asks
  // here, and looks for the result in each pass. It's there once.
  void format();
  bool takeFormatted(CareLog::Erased& result);

  uint32_t usedBytes() const { return used_; }  // Of the whole partition, measured each hour
  // The side of any feed that's running: 1 left, 2 right, 3 both, as for a bottle. 0 for none.
  uint8_t feeding() const { return feeding_; }

 private:
  enum class Format : uint8_t { None, Asked, Done };
  static void run(void* self);
  void makeSpace();
  uint32_t erase(uint32_t now);
  bool tendDue(uint32_t now);
  uint32_t tend(uint32_t now);
  void followFeeds(uint32_t now);
  bool saveVoc(const BoardReport& board, uint32_t now);

  CareLog& care_;
  RoomHistory& room_;
  Flash& flash_;
  StateStore& state_;
  std::function<bool(uint32_t phone)> forgetPhones_;
  std::atomic<bool> kept_ {false};
  std::atomic<bool> saveAll_ {false};
  std::atomic<bool> saved_ {false};
  std::atomic<Format> format_ {Format::None};
  CareLog::Erased formatted_ = CareLog::Erased::No;  // Once format_ is Done
  std::atomic<uint32_t> used_ {0};
  std::atomic<uint8_t> feeding_ {0};
  bool began_ = false;
  bool measured_ = false;
  bool widened_ = false;
  bool trimming_ = true;
  bool retry_ = false;
  bool erasing_ = false;
  bool refused_ = false;  // By flash, at triedAt_
  bool tending_ = false;
  bool tendingInTime_ = false;  // And it began with a time that can be trusted
  bool tended_ = false;         // Once since start-up
  bool tendedInTime_ = false;   // And with such a time
  uint8_t tendRefusals_ = 0;
  uint32_t sampledAt_ = 0;
  uint32_t measuredAt_ = 0;
  uint32_t vocAt_ = 0;
  uint32_t triedAt_ = 0;
  uint32_t tendAt_ = 0;     // When the daily work last ended, or was last refused
  uint32_t feedSeq_ = 0;
  uint32_t feedAt_ = 0;
};

}  // namespace clover
