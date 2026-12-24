#include "Stcc4.h"

namespace clover {

using namespace stcc4;

// Probe: stop any measurement left running from before a restart, check the product ID, tell it the
// air pressure, then start continuous mode. Each step is one transaction; the waits between them are
// turns away.
void Stcc4::turn(Bus& bus, uint32_t now) {
  switch (step_) {
    case Step::Stop: {
      const I2c r = bus.command(address, stopContinuous);
      if (r == I2c::Nack) return notThere(now);
      if (r != I2c::Ok) return problem(now);
      step_ = Step::AskId;
      return comeBack(now, stopMs);
    }
    case Step::AskId:
      if (bus.command(address, getProductId) != I2c::Ok) return problem(now);
      step_ = Step::ReadId;
      return comeBack(now, 2);
    case Step::ReadId: {
      uint16_t words[6];
      if (bus.readWords(address, words, 6) != I2c::Ok) return problem(now);
      if ((uint32_t(words[0]) << 16 | words[1]) != productId) return problem(now);
      health_.found();
      // It forgets the pressure when its power goes, so it's told before each start, unless it assumes it anyway.
      step_ = pressure_ == usualPressure ? Step::Start : Step::Tell;
      return comeBack(now, 1);
    }
    case Step::Tell: {
      const bool measuring = health_.state() == PartState::Ok;
      const bool taken = bus.command(address, setPressure, &pressure_, 1) == I2c::Ok;
      told_ = taken ? pressure_ : 0;
      if (!taken && failed(now)) {
        step_ = Step::Stop;
        return;
      }
      // Without it CO₂ is only less exact. So the readings go on, and it's told again after the next one.
      step_ = measuring ? Step::Ask : Step::Start;
      return comeBack(now, measuring ? firstReadMs : 2);
    }
    case Step::Start:
      if (bus.command(address, startContinuous) != I2c::Ok) return problem(now);
      startedAt_ = now;
      retried_ = false;
      step_ = Step::Ask;
      return comeBack(now, firstReadMs);
    case Step::Ask: {
      const I2c r = bus.command(address, readMeasurement);
      if (r == I2c::Nack && !retried_) {
        retried_ = true;
        return comeBack(now, noDataRetryMs);
      }
      if (r != I2c::Ok) return problem(now);
      step_ = Step::Read;
      return comeBack(now, 2);
    }
    case Step::Read: {
      uint16_t words[4];
      const I2c r = bus.readWords(address, words, 4);
      if (r == I2c::Nack && !retried_) {  // No new data yet.
        retried_ = true;
        step_ = Step::Ask;
        return comeBack(now, noDataRetryMs);
      }
      if (r != I2c::Ok) return problem(now);
      health_.success();
      health_.ready();
      retried_ = false;
      step_ = pressure_ == told_ ? Step::Ask : Step::Tell;
      comeBack(now, pressure_ == told_ ? readEveryMs : readEveryMs - firstReadMs);

      const Measurement m = decode(words);
      climateOk_ = m.climateValid;
      celsius_ = m.temperature;
      humidity_ = m.humidity;
      climateAt_ = now;
      const bool warming = now - startedAt_ < bypassMs + firstReadMs;
      const float celsius = m.temperature + offset_;
      const float humidity = humidityAt(m.humidity, m.temperature, celsius);
      store_.update([&](Readings& readings) {
        readings.co2 = {float(m.co2), warming ? Quality::Warming : m.climateValid ? Quality::Good : Quality::Reduced, now};
        const Quality climate = m.climateValid ? Quality::Good : Quality::Missing;
        readings.temperature = {celsius, climate, now};
        readings.humidity = {humidity, climate, now};
      });
      return;
    }
  }
}

void Stcc4::setOffset(float celsius) {
  if (celsius == offset_) return;
  offset_ = celsius;
  store_.update([&](Readings& readings) {
    if (readings.temperature.quality == Quality::Missing) return;
    readings.temperature.value = celsius_ + offset_;
    readings.humidity.value = humidityAt(humidity_, celsius_, celsius_ + offset_);
  });
}

void Stcc4::setAltitude(int32_t metres) {
  const uint16_t pressure = pressureAt(metres);
  if (pressure == pressure_) return;
  pressure_ = pressure;
  if (step_ != Step::Ask || health_.state() != PartState::Ok) return;  // Then it's told on the way.
  step_ = Step::Tell;
  hurry();
}

void Stcc4::problem(uint32_t now) {
  retried_ = false;
  if (failed(now)) {
    step_ = Step::Stop;
    return;
  }
  // Once running, try the next read; before that, start the probe again.
  step_ = health_.state() == PartState::Ok ? Step::Ask : Step::Stop;
  comeBack(now, PartDriver::retryMs);
}

void Stcc4::lost() {
  climateOk_ = false;
  store_.update([](Readings& r) {
    r.co2.quality = Quality::Missing;
    r.temperature.quality = Quality::Missing;
    r.humidity.quality = Quality::Missing;
  });
}

bool Stcc4::climate(uint32_t now, float& celsius, float& humidity) const {
  if (!climateOk_ || health_.state() != PartState::Ok || now - climateAt_ > climateFreshMs) return false;
  celsius = celsius_;
  humidity = humidity_;
  return true;
}

}  // namespace clover
