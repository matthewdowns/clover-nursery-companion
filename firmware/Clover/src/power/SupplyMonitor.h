// Watches the charger's 5 V, at the XIAO's 5V pin, through the 100 kΩ / 47 kΩ divider on A0, and sets the LED cap.
// Pure logic: the caller passes in readings and the time, so host tests can drive it.
#pragma once
#include <stdint.h>

namespace clover {

enum class Supply : uint8_t { Unknown, Good, Weak, Unmeasured };

struct SupplyConfig {
  uint16_t goodMv = 4600;  // At or above this, the charger is fine.
  uint16_t sagMv = 4400;   // Below this while the LEDs are lit, step the cap down.
  uint16_t leastMv = 1000;  // The board couldn't run below this, so the divider isn't connected.
  uint8_t weakCap = 50;    // Percent of the family cap for a weak or unmeasured charger.
  uint8_t stepCap = 10;    // Percent removed at each step while sagging.
  uint8_t minCap = 10;
  uint32_t stepMs = 1000;
  uint32_t recoverMs = 60UL * 60 * 1000;  // An hour without a weak reading restores the full cap.
};

class SupplyMonitor {
 public:
  static constexpr uint8_t window = 8;  // Samples averaged, about 0.8 s at 10 Hz.

  explicit SupplyMonitor(const SupplyConfig& config = SupplyConfig()) : cfg_(config) {}

  // Millivolts at the ADC pin to millivolts on the supply.
  static uint16_t supplyFromPin(uint16_t pinMv) { return uint16_t(uint32_t(pinMv) * 147 / 47); }

  void begin(bool afterBrownout, uint32_t now);
  void sample(uint16_t pinMv, uint32_t now, bool ledsLit);

  Supply state() const;
  uint16_t millivolts() const { return average_; }
  uint16_t lowest() const { return lowest_ == UINT16_MAX ? 0 : lowest_; }
  uint8_t capPercent() const { return state() == Supply::Unmeasured && cap_ > cfg_.weakCap ? cfg_.weakCap : cap_; }
  bool weak() const { return weak_; }

 private:
  SupplyConfig cfg_;
  uint16_t samples_[window] {};
  uint8_t next_ = 0;
  uint8_t filled_ = 0;
  uint16_t average_ = 0;
  uint16_t lowest_ = UINT16_MAX;
  uint8_t cap_ = 100;
  bool weak_ = false;
  uint32_t lastWeak_ = 0;
  uint32_t lastStep_ = 0;
};

}  // namespace clover
