// The flower LEDs' data line: SK6812 frames sent by the RMT peripheral, which holds the line
// low between frames. Timing from the SK6812RGBW datasheet; check it with a scope on the bench.
#pragma once
#include <Arduino.h>
#include "Pipeline.h"

namespace clover::lights {

class LedStrip {
 public:
  static constexpr uint32_t tickHz = 10000000;  // 100 ns per tick
  // SK6812: a 0 is 0.3 µs high then 0.9 µs low; a 1 is 0.6 µs high then 0.6 µs low (each ±0.15 µs).
  static constexpr uint16_t zeroHigh = 3, zeroLow = 9, oneHigh = 6, oneLow = 6;
  static constexpr uint32_t timeoutMs = 5;  // 14 LEDs take about 0.6 ms.

  bool begin(uint8_t pin);
  // Sends one frame, in the strip's channel order. Returns false if the RMT refused it.
  bool send(const Frame& frame);
  bool ready() const { return ready_; }

 private:
  uint8_t pin_ = 0;
  bool ready_ = false;
  rmt_data_t symbols_[maxLeds * 4 * 8];
};

}  // namespace clover::lights
