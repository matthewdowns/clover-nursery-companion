// What the flowers show about Clover itself, and when: only after the service button asks.
// Pure logic: the caller passes in the device's condition and the time, and lights the flowers.
#pragma once
#include <stdint.h>

namespace clover {

struct Rgb {
  uint8_t r, g, b;
  bool operator==(const Rgb& other) const { return r == other.r && g == other.g && b == other.b; }
  bool operator!=(const Rgb& other) const { return !(*this == other); }
};

namespace colours {
constexpr Rgb off {0, 0, 0};
constexpr Rgb green {0, 255, 0};
constexpr Rgb red {255, 0, 0};
constexpr Rgb blue {0, 0, 255};
constexpr Rgb amber {255, 140, 0};
constexpr Rgb purple {160, 0, 255};
}  // namespace colours

// One steady colour, on one flower or both. Off leaves the flowers to their scene.
struct Glow {
  Rgb colour = colours::off;
  bool oneFlower = false;
  bool on() const { return colour != colours::off; }
  bool operator==(const Glow& other) const { return colour == other.colour && oneFlower == other.oneFlower; }
};

struct StatusInputs {
  bool hotspot = false;
  bool powerWeak = false;
  bool sensorFault = false;
  bool wifiProblem = false;
  bool clockProblem = false;
};

// In priority order: the flowers show only the first that applies.
enum class Status : uint8_t { Hotspot, PowerWeak, SensorFault, Wifi, Clock, Good };

Status classify(const StatusInputs& inputs);
const char* describe(Status status);

class StatusLight {
 public:
  static constexpr uint32_t showMs = 5000;

  void show(uint32_t now) { set(Mode::Show, now); }
  void holding(uint32_t now) { set(Mode::Hold, now); }  // One blue flower: keep holding
  void confirmed(uint32_t now) { set(Mode::Confirm, now); }  // Both blue: the hotspot is starting
  void off() { mode_ = Mode::Off; }

  Glow glow(const StatusInputs& inputs, uint32_t now) const;

 private:
  enum class Mode : uint8_t { Off, Show, Hold, Confirm };
  void set(Mode mode, uint32_t now) {
    mode_ = mode;
    since_ = now;
  }
  Mode mode_ = Mode::Off;
  uint32_t since_ = 0;
};

}  // namespace clover
