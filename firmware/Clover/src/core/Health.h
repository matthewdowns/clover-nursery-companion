// Facts about the board itself: why it last reset, how long it has run, memory and loop timing.
#pragma once
#include <stdint.h>

namespace clover {

class Health {
 public:
  void begin();
  void loopTook(uint32_t micros) {
    if (micros > slowestLoop_) slowestLoop_ = micros;
  }

  bool afterBrownout() const { return brownout_; }
  bool afterCrash() const { return crash_; }
  const char* resetReason() const { return reason_; }
  uint32_t slowestLoopMicros() const { return slowestLoop_; }

 private:
  const char* reason_ = "unknown";
  bool brownout_ = false;
  bool crash_ = false;
  uint32_t slowestLoop_ = 0;
};

}  // namespace clover
