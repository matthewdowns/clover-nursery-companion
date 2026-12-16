// What the hidden service light shows, and when. Dark unless the button asks.
// Pure logic: the caller passes in the device's condition and the time, and drives the LED.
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
constexpr Rgb amber {255, 96, 0};
constexpr Rgb purple {160, 0, 255};
constexpr Rgb white {255, 255, 255};
}  // namespace colours

// Sensor numbers for the red blinks.
enum class Part : uint8_t { None = 0, Pod = 1, Voc = 2, Light = 3, Clock = 4 };

struct StatusInputs {
  bool hotspot = false;
  bool powerWeak = false;
  Part faultyPart = Part::None;
  bool wifiProblem = false;
  bool clockProblem = false;
};

// In priority order: the light shows only the first that applies.
enum class Status : uint8_t { Hotspot, PowerWeak, SensorFault, Wifi, Clock, Good };

Status classify(const StatusInputs& inputs);
const char* describe(Status status);

class StatusLight {
 public:
  static constexpr uint32_t bootMs = 500;
  static constexpr uint32_t showMs = 5000;
  static constexpr uint32_t blinkOnMs = 300;
  static constexpr uint32_t blinkOffMs = 300;
  static constexpr uint32_t blinkPauseMs = 1000;
  static constexpr uint32_t holdBlinkMs = 500;
  static constexpr uint32_t confirmMs = 5000;

  void boot(uint32_t now) { set(Mode::Boot, now); }
  void show(uint32_t now) { set(Mode::Show, now); }
  void holding(uint32_t now) { set(Mode::Hold, now); }
  void confirmed(uint32_t now) { set(Mode::Confirm, now); }
  void off() { mode_ = Mode::Off; }

  Rgb colour(const StatusInputs& inputs, uint32_t now) const;

 private:
  enum class Mode : uint8_t { Off, Boot, Show, Hold, Confirm };
  void set(Mode mode, uint32_t now) {
    mode_ = mode;
    since_ = now;
  }
  Mode mode_ = Mode::Off;
  uint32_t since_ = 0;
};

}  // namespace clover
