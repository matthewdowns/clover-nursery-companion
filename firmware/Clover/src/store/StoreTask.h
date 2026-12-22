// The task that looks after storage, so the main loop never does: loads the family's log, saves room
// history and the VOC index's state, and saves what's waiting before a planned restart.
#pragma once
#include <stdint.h>
#include <atomic>
#include "../core/StateStore.h"
#include "CareLog.h"
#include "RoomHistory.h"

namespace clover {

class StoreTask {
 public:
  static constexpr uint32_t stackBytes = 8192;
  static constexpr uint32_t idleMs = 250;
  static constexpr uint32_t measureEveryMs = 60UL * 60 * 1000;
  static constexpr uint32_t retryMs = 60000;  // After flash refused room history

  StoreTask(CareLog& care, RoomHistory& room, Flash& flash, StateStore& state)
      : care_(care), room_(room), flash_(flash), state_(state) {}

  bool start();
  // One piece of work. Returns how long to rest before the next.
  uint32_t turn(uint32_t now);

  // Before a planned restart: saves what's waiting. The loop restarts once saved() is true, or after
  // a few seconds without it.
  void saveAll() { saveAll_ = true; }
  bool saved() const { return saved_; }

  uint32_t usedBytes() const { return used_; }  // Of the whole partition, measured each hour

 private:
  static void run(void* self);
  void makeSpace();
  bool saveVoc(const BoardReport& board, uint32_t now);

  CareLog& care_;
  RoomHistory& room_;
  Flash& flash_;
  StateStore& state_;
  std::atomic<bool> saveAll_ {false};
  std::atomic<bool> saved_ {false};
  std::atomic<uint32_t> used_ {0};
  bool began_ = false;
  bool measured_ = false;
  bool widened_ = false;
  bool trimming_ = true;
  bool retry_ = false;
  uint32_t sampledAt_ = 0;
  uint32_t measuredAt_ = 0;
  uint32_t vocAt_ = 0;
  uint32_t triedAt_ = 0;
};

}  // namespace clover
