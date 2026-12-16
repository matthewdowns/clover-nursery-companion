#include "StatusLight.h"

namespace clover {

Status classify(const StatusInputs& inputs) {
  if (inputs.hotspot) return Status::Hotspot;
  if (inputs.powerWeak) return Status::PowerWeak;
  if (inputs.faultyPart != Part::None) return Status::SensorFault;
  if (inputs.wifiProblem) return Status::Wifi;
  if (inputs.clockProblem) return Status::Clock;
  return Status::Good;
}

const char* describe(Status status) {
  switch (status) {
    case Status::Hotspot: return "blue: setup hotspot is on";
    case Status::PowerWeak: return "red: power is weak";
    case Status::SensorFault: return "red blinks: a sensor needs attention";
    case Status::Wifi: return "amber: Wi-Fi is weak or disconnected";
    case Status::Clock: return "purple: the clock lost its time";
    case Status::Good: return "green: all good";
  }
  return "unknown";
}

namespace {

Rgb steady(Status status) {
  switch (status) {
    case Status::Hotspot: return colours::blue;
    case Status::PowerWeak: return colours::red;
    case Status::SensorFault: return colours::red;
    case Status::Wifi: return colours::amber;
    case Status::Clock: return colours::purple;
    case Status::Good: return colours::green;
  }
  return colours::off;
}

}  // namespace

Rgb StatusLight::colour(const StatusInputs& inputs, uint32_t now) const {
  const uint32_t t = now - since_;
  switch (mode_) {
    case Mode::Off:
      return colours::off;
    case Mode::Boot:
      return t < bootMs ? colours::green : colours::off;
    case Mode::Hold:
      return (t / holdBlinkMs) % 2 == 0 ? colours::blue : colours::off;
    case Mode::Confirm:
      return t < confirmMs ? colours::blue : colours::off;
    case Mode::Show:
      break;
  }

  const Status status = classify(inputs);
  if (status != Status::SensorFault) return t < showMs ? steady(status) : colours::off;

  // N red blinks, a pause, repeated. Show at least two full rounds so the count can be read.
  const uint32_t blinks = uint8_t(inputs.faultyPart);
  const uint32_t flashing = blinks * (blinkOnMs + blinkOffMs);
  const uint32_t round = flashing + blinkPauseMs;
  const uint32_t span = 2 * round > showMs ? 2 * round : showMs;
  if (t >= span) return colours::off;
  const uint32_t at = t % round;
  if (at >= flashing) return colours::off;
  return at % (blinkOnMs + blinkOffMs) < blinkOnMs ? colours::red : colours::off;
}

}  // namespace clover
