#include "Sgp41.h"
#include "Parts.h"

namespace clover {

using namespace sgp41;

namespace {
// Time left until a second after `start`, or none if that has passed.
uint32_t untilSecondAfter(uint32_t start, uint32_t now) {
  const int32_t left = int32_t(start + Sgp41::everyMs - now);
  return left > 0 ? uint32_t(left) : 0;
}
}  // namespace

Sgp41::Sgp41(StateStore& store, const Stcc4& climate) : store_(store), climate_(climate) {
  GasIndexAlgorithm_init(&voc_, GasIndexAlgorithm_ALGORITHM_TYPE_VOC);
  GasIndexAlgorithm_init(&nox_, GasIndexAlgorithm_ALGORITHM_TYPE_NOX);
}

void Sgp41::turn(Bus& bus, uint32_t now) {
  switch (step_) {
    case Step::AskSerial: {
      const I2c r = bus.command(address, getSerialNumber);
      if (r == I2c::Nack) return notThere(now);
      if (r != I2c::Ok) return problem(now);
      step_ = Step::ReadSerial;
      return comeBack(now, 2);
    }
    case Step::ReadSerial: {
      uint16_t serial[3];
      if (bus.readWords(address, serial, 3) != I2c::Ok) return problem(now);
      health_.found();
      conditionStart_ = now;
      step_ = Step::Condition;
      return comeBack(now, 1);
    }
    case Step::Condition: {
      cycleAt_ = now;
      const uint16_t args[2] = {humidityTicks(defaultHumidity), temperatureTicks(defaultTemperature)};
      if (bus.command(address, executeConditioning, args, 2) != I2c::Ok) return problem(now);
      step_ = Step::ReadCondition;
      return comeBack(now, commandMs + 2);
    }
    case Step::ReadCondition: {
      uint16_t sraw;
      if (bus.readWords(address, &sraw, 1) != I2c::Ok) return problem(now);
      health_.success();
      // Conditioning runs once a second and must stop at 10 s.
      step_ = cycleAt_ + everyMs - conditionStart_ >= conditioningMs ? Step::Measure : Step::Condition;
      return comeBack(now, untilSecondAfter(cycleAt_, now));
    }
    case Step::Measure: {
      cycleAt_ = now;
      float celsius = defaultTemperature;
      float humidity = defaultHumidity;
      compensated_ = climate_.climate(now, celsius, humidity);
      const uint16_t args[2] = {humidityTicks(humidity), temperatureTicks(celsius)};
      if (bus.command(address, measureRawSignals, args, 2) != I2c::Ok) return problem(now);
      step_ = Step::ReadMeasure;
      return comeBack(now, commandMs + 2);
    }
    case Step::ReadMeasure: {
      uint16_t sraw[2];
      if (bus.readWords(address, sraw, 2) != I2c::Ok) return problem(now);
      health_.success();
      health_.ready();
      step_ = Step::Measure;
      comeBack(now, untilSecondAfter(cycleAt_, now));

      int32_t vocIndex = 0;
      int32_t noxIndex = 0;
      if (samples_ < learnedAfter) ++samples_;
      GasIndexAlgorithm_process(&voc_, sraw[0], &vocIndex);
      GasIndexAlgorithm_process(&nox_, sraw[1], &noxIndex);
      // The algorithm gives 0 while it settles, for the first 45 samples.
      const Quality settled = compensated_ ? Quality::Good : Quality::Reduced;
      store_.update([&](Readings& readings) {
        readings.vocIndex = {float(vocIndex), vocIndex ? settled : Quality::Warming, now};
        readings.noxIndex = {float(noxIndex), noxIndex ? settled : Quality::Warming, now};
      });
      return;
    }
  }
}

VocState Sgp41::state() const {
  VocState state;
  state.usable = restored_ || samples_ >= learnedAfter;
  if (state.usable) GasIndexAlgorithm_get_states(&voc_, &state.mean, &state.deviation);
  return state;
}

bool Sgp41::restore(const VocState& state) {
  if (samples_ || restored_ || !state.usable) return false;
  GasIndexAlgorithm_set_states(&voc_, state.mean, state.deviation);
  restored_ = true;
  return true;
}

void Sgp41::problem(uint32_t now) {
  if (failed(now)) {
    step_ = Step::AskSerial;
    return;
  }
  // Once measuring, skip this sample. An error while conditioning ends conditioning early, since
  // starting it again could run the heater past its 10 s limit. Before that, probe again.
  const bool conditioning = step_ == Step::Condition || step_ == Step::ReadCondition;
  step_ = health_.state() == PartState::Ok || conditioning ? Step::Measure : Step::AskSerial;
  comeBack(now, retryMs);
}

void Sgp41::lost() {
  // The algorithm keeps what it has learned: a short unplug shouldn't restart the baseline.
  store_.update([](Readings& readings) {
    readings.vocIndex.quality = Quality::Missing;
    readings.noxIndex.quality = Quality::Missing;
  });
}

}  // namespace clover
