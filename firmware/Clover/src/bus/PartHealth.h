// The four states every optional part moves through. Missing is normal: a part that never
// answered is absent, not a fault. A part that answered once and then failed is faulty.
// Pure logic, so host tests can check it.
#pragma once
#include <stdint.h>

namespace clover {

enum class PartState : uint8_t { Absent, Starting, Ok, Faulty };

inline const char* partStateName(PartState state) {
  switch (state) {
    case PartState::Absent: return "absent";
    case PartState::Starting: return "starting";
    case PartState::Ok: return "ok";
    case PartState::Faulty: return "faulty";
  }
  return "unknown";
}

class PartHealth {
 public:
  static constexpr uint8_t errorsToFault = 3;
  static constexpr uint32_t reprobeMs = 30000;

  PartState state() const { return state_; }
  uint32_t errors() const { return errors_; }
  uint8_t errorsInRow() const { return inRow_; }

  // The part answered a probe and identified itself. That alone doesn't clear its run of
  // errors: a part that answers probes but never gives a reading still goes faulty.
  void found() {
    seen_ = true;
    state_ = PartState::Starting;
  }
  // Its first good reading.
  void ready() { state_ = PartState::Ok; }
  // A good reading.
  void success() { inRow_ = 0; }
  // A NACK, bad CRC or bus error after it answered. Returns true when this one made it faulty.
  bool failure() {
    ++errors_;
    if (++inRow_ < errorsToFault || state_ == PartState::Faulty) return false;
    state_ = PartState::Faulty;
    return true;
  }
  // Nothing answered a probe. A part seen since boot stays faulty until it comes back.
  void missing() {
    state_ = seen_ ? PartState::Faulty : PartState::Absent;
    inRow_ = 0;
  }

 private:
  PartState state_ = PartState::Absent;
  bool seen_ = false;
  uint8_t inRow_ = 0;
  uint32_t errors_ = 0;
};

}  // namespace clover
