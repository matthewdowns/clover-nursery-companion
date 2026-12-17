#include "Veml7700.h"
#include "Parts.h"

namespace clover {

using namespace veml7700;

namespace {

I2c readRegister(Bus& bus, uint8_t reg, uint16_t& value) {
  uint8_t data[2];
  const I2c r = bus.writeRead(address, &reg, 1, data, 2);
  if (r == I2c::Ok) value = uint16_t(data[0] | data[1] << 8);
  return r;
}

}  // namespace

void Veml7700::turn(Bus& bus, uint32_t now) {
  switch (step_) {
    case Step::Probe: {
      uint16_t value = 0;
      const I2c r = readRegister(bus, regId, value);
      if (r == I2c::Nack) return notThere(now);
      if (r != I2c::Ok || (value & 0xFF) != (id & 0xFF)) return problem(now);
      health_.found();
      range_ = startRange;
      step_ = Step::Configure;
      return comeBack(now, 1);
    }
    case Step::Configure: {
      const uint16_t value = config(range_);
      const uint8_t data[3] = {regConfig, uint8_t(value), uint8_t(value >> 8)};
      if (bus.write(address, data, 3) != I2c::Ok) return problem(now);
      step_ = Step::Read;
      // Datasheet: 2.5 ms to power on, then a full integration. Vishay's note and Adafruit's
      // testing both say to wait about twice the integration time before trusting the result.
      return comeBack(now, 2u * integrationMs(range_) + 5);
    }
    case Step::Read: {
      uint16_t counts = 0;
      if (readRegister(bus, regAls, counts) != I2c::Ok) return problem(now);
      health_.success();
      const uint8_t better = nextRange(counts, range_);
      if (better != range_) {
        range_ = better;
        step_ = Step::Configure;
        return comeBack(now, 1);
      }
      health_.ready();
      step_ = ++reads_ % verifyEvery == 0 ? Step::Verify : Step::Read;
      comeBack(now, everyMs);

      const float value = lux(counts, range_);
      const bool usable = flowers_ < flowersMaxPercent;
      if (usable) {
        room_.sample(value, now);
      } else {
        room_.skip();
      }
      const Room room = room_.room();
      store_.update([&](Readings& readings) {
        readings.lux = {value, usable ? Quality::Good : Quality::Reduced, now};
        readings.room = room;
      });
      return;
    }
    case Step::Verify: {
      uint16_t value = 0;
      if (readRegister(bus, regConfig, value) != I2c::Ok) return problem(now);
      // A different config means the part lost power and woke up shut down. Set it up again.
      step_ = value == config(range_) ? Step::Read : Step::Configure;
      return comeBack(now, 1);
    }
  }
}

void Veml7700::problem(uint32_t now) {
  if (failed(now)) {
    step_ = Step::Probe;
    return;
  }
  step_ = health_.state() == PartState::Ok ? Step::Verify : Step::Probe;
  comeBack(now, retryMs);
}

void Veml7700::lost() {
  room_ = RoomLight(roomConfig_);
  store_.update([](Readings& readings) {
    readings.lux.quality = Quality::Missing;
    readings.room = Room::Unknown;
  });
}

}  // namespace clover
