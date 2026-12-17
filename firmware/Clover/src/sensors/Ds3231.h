// DS3231 clock: read once at boot. Its oscillator-stop flag means the time can't be trusted.
// The status register is checked every minute, so a clock that goes missing or stops is noticed.
#pragma once
#include "../core/StateStore.h"
#include "PartDriver.h"

namespace clover {

class Ds3231 : public PartDriver {
 public:
  static constexpr uint32_t checkEveryMs = 60000;

  explicit Ds3231(StateStore& store) : store_(store) {}

  void turn(Bus& bus, uint32_t now) override;
  // Reads the time again on the next turn. Milestone 4 calls this after an internet time sync.
  void reread() { if (step_ == Step::Check) step_ = Step::ReadTime; }
  // Read, but not to be trusted: its oscillator stopped, or its registers made no sense.
  bool timeLost() const { return health_.state() == PartState::Ok && timeLost_; }

 private:
  enum class Step : uint8_t { Probe, ReadTime, Check };
  void problem(uint32_t now);
  void lost() override;

  StateStore& store_;
  Step step_ = Step::Probe;
  bool stopped_ = false;
  bool timeLost_ = false;
};

}  // namespace clover
