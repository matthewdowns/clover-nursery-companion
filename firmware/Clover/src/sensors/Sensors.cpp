#include "Sensors.h"

namespace clover {

void Sensors::begin(Print& log) {
  log_ = &log;
  bus_.add(pod_);
  bus_.add(voc_);
  bus_.add(light_);
  bus_.add(clock_);
}

void Sensors::tick() {
  for (uint8_t i = 0; i < sensorPartCount; ++i) {
    const SensorPart part = SensorPart(i);
    const PartHealth& health = driver(part).health();
    PartReport& was = reported_[i];
    if (health.state() == was.state && health.errors() == was.errors) continue;
    // Absent at boot is normal and goes unsaid. Every change after that is logged.
    if (health.state() != was.state && log_) log_->printf("%s: %s\n", describe(part), partStateName(health.state()));
    was = {health.state(), health.errors()};
    const PartReport now = was;
    store_.update([&](Readings& readings) { readings.parts[i] = now; });
  }
}

Part Sensors::faultyPart() const {
  for (uint8_t i = 0; i < sensorPartCount; ++i) {
    if (driver(SensorPart(i)).health().state() == PartState::Faulty) return Part(i + 1);
  }
  return Part::None;
}

bool Sensors::clockLost() const { return clock_.timeLost(); }

const char* Sensors::describe(SensorPart part) {
  switch (part) {
    case SensorPart::Pod: return "Pod (STCC4 + SHT41 at 0x64)";
    case SensorPart::Voc: return "VOC (SGP41 at 0x59)";
    case SensorPart::Light: return "Light (VEML7700 at 0x10)";
    case SensorPart::Clock: return "Clock (DS3231 at 0x68)";
  }
  return "unknown part";
}

const PartDriver& Sensors::driver(SensorPart part) const {
  switch (part) {
    case SensorPart::Pod: return pod_;
    case SensorPart::Voc: return voc_;
    case SensorPart::Light: return light_;
    case SensorPart::Clock: return clock_;
  }
  return pod_;
}

}  // namespace clover
