#include "Ds3231.h"
#include "Parts.h"

namespace clover {

using namespace ds3231;

void Ds3231::turn(Bus& bus, uint32_t now) {
  // A write goes ahead of the next check or read. Any delay since it was asked for is added, so a
  // retry never sets the clock to an old second.
  if (writePending_ && health_.state() == PartState::Ok && (step_ == Step::Check || step_ == Step::ReadTime)) {
    uint8_t data[8] = {regTime};
    encode(writeUtc_ + (now - writeAt_) / 1000, data + 1);
    if (bus.write(address, data, 8) != I2c::Ok) return problem(now);
    writePending_ = false;
    step_ = Step::ClearFlag;
    return comeBack(now, 1);
  }
  switch (step_) {
    case Step::ClearFlag: {
      // Writing 0 clears the oscillator-stop flag. It also turns off the unused 32 kHz output.
      const uint8_t data[2] = {regStatus, 0x00};
      if (bus.write(address, data, 2) != I2c::Ok) return problem(now);
      stopped_ = false;
      step_ = Step::ReadTime;
      return comeBack(now, 1);
    }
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
      if (++checks_ >= checksPerRead) {
        checks_ = 0;
        step_ = Step::ReadTime;
        return comeBack(now, 1);
      }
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
      ++reads_;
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
  writePending_ = false;
  store_.update([](Readings& readings) { readings.clock = ClockReading(); });
}

}  // namespace clover
