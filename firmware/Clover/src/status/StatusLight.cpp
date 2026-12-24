#include "StatusLight.h"

namespace clover {

Status classify(const StatusInputs& inputs) {
  if (inputs.hotspot) return Status::Hotspot;
  if (inputs.powerWeak) return Status::PowerWeak;
  if (inputs.sensorFault) return Status::SensorFault;
  if (inputs.wifiProblem) return Status::Wifi;
  if (inputs.clockProblem) return Status::Clock;
  return Status::Good;
}

const char* describe(Status status) {
  switch (status) {
    case Status::Hotspot: return "blue, setup hotspot is on";
    case Status::PowerWeak: return "red, power is weak";
    case Status::SensorFault: return "one red flower, a sensor needs attention";
    case Status::Wifi: return "amber, Wi-Fi is weak or disconnected";
    case Status::Clock: return "purple, the clock lost its time";
    case Status::Good: return "green, no problems found";
  }
  return "unknown";
}

namespace {

Glow glowFor(Status status) {
  switch (status) {
    case Status::Hotspot: return {colours::blue, false};
    case Status::PowerWeak: return {colours::red, false};
    case Status::SensorFault: return {colours::red, true};
    case Status::Wifi: return {colours::amber, false};
    case Status::Clock: return {colours::purple, false};
    case Status::Good: return {colours::green, false};
  }
  return {};
}

}  // namespace

Glow StatusLight::glow(const StatusInputs& inputs, uint32_t now) const {
  if (mode_ == Mode::Hold) return {colours::blue, true};
  if (mode_ == Mode::Off || now - since_ >= showMs) return {};
  return mode_ == Mode::Confirm ? Glow {colours::blue, false} : glowFor(classify(inputs));
}

}  // namespace clover
