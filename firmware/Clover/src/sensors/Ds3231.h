// DS3231 clock: read at boot and every hour after. Its oscillator-stop flag means the time can't be
// trusted. The status register is checked every minute, so a clock that goes missing or stops is
// noticed. Writing the time clears the flag.
#pragma once
#include "../core/StateStore.h"
#include "PartDriver.h"

namespace clover {

class Ds3231 : public PartDriver {
 public:
  static constexpr uint32_t checkEveryMs = 60000;
  static constexpr uint8_t checksPerRead = 60;  // The time is read again every hour.

  explicit Ds3231(StateStore& store) : store_(store) {}

  void turn(Bus& bus, uint32_t now) override;
  // Reads the time again on its next turn, such as after an internet time sync.
  void reread() {
    if (step_ != Step::Check) return;
    step_ = Step::ReadTime;
    hurry();
  }
  // Sets the clock on its next turn to `utc`, the time at millis() `at`, plus however long the turn
  // took to come. Then clears its oscillator-stop flag and reads it back.
  void write(uint32_t utc, uint32_t at) {
    writeUtc_ = utc;
    writeAt_ = at;
    writePending_ = true;
    hurry();
  }
  // Counts completed time reads, so others can tell a new reading has arrived.
  uint32_t reads() const { return reads_; }
  // Read, but not to be trusted: its oscillator stopped, or its registers made no sense.
  bool timeLost() const { return health_.state() == PartState::Ok && timeLost_; }

 private:
  enum class Step : uint8_t { Probe, ReadTime, Check, ClearFlag };
  void problem(uint32_t now);
  void lost() override;

  StateStore& store_;
  Step step_ = Step::Probe;
  bool stopped_ = false;
  bool timeLost_ = false;
  bool writePending_ = false;
  uint32_t writeUtc_ = 0;
  uint32_t writeAt_ = 0;
  uint32_t reads_ = 0;
  uint8_t checks_ = 0;
};

}  // namespace clover
