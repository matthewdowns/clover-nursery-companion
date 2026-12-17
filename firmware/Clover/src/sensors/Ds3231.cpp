#include "Ds3231.h"
#include "Parts.h"

namespace clover {

using namespace ds3231;

void Ds3231::turn(Bus& bus, uint32_t now) {
  switch (step_) {
    case Step::Probe:
    case Step::Check: {
      const uint8_t reg = regStatus;
      uint8_t status = 0;
      const I2c r = bus.writeRead(address, &reg, 1, &status, 1);
      if (r == I2c::Nack && step_ == Step::Probe) return notThere(now);
      if (r != I2c::Ok) return problem(now);
      const bool stopped = status & oscillatorStopped;
      if (step_ == Step::Probe) {
        health_.found();
        stopped_ = stopped;
        step_ = Step::ReadTime;
        return comeBack(now, 1);
      }
      if (stopped && !stopped_) {
        stopped_ = true;
        timeLost_ = true;
        store_.update([](Readings& readings) { readings.clock.valid = false; });
      }
      health_.success();
      return comeBack(now, checkEveryMs);
    }
    case Step::ReadTime: {
      const uint8_t reg = regTime;
      uint8_t regs[7];
      if (bus.writeRead(address, &reg, 1, regs, 7) != I2c::Ok) return problem(now);
      health_.success();
      health_.ready();
      uint32_t utc = 0;
      const bool valid = decode(regs, utc) && !stopped_;
      timeLost_ = !valid;
      store_.update([&](Readings& readings) { readings.clock = {true, valid, utc, now}; });
      step_ = Step::Check;
      return comeBack(now, checkEveryMs);
    }
  }
}

void Ds3231::problem(uint32_t now) {
  if (failed(now)) {
    step_ = Step::Probe;
    return;
  }
  if (health_.state() != PartState::Ok) step_ = Step::Probe;
  comeBack(now, retryMs);
}

void Ds3231::lost() {
  store_.update([](Readings& readings) { readings.clock = ClockReading(); });
}

}  // namespace clover
