// The flower LEDs' data line: SK6812 frames sent by the RMT peripheral, which holds the line
// low between frames. The timing is inside both the SK6812RGBW's and the WS2812B's limits; check it with
// a scope on the bench.
#pragma once
#include <Arduino.h>
#include "Pipeline.h"

namespace clover::lights {

class LedStrip {
 public:
  static constexpr uint32_t tickHz = 10000000;  // 100 ns per tick
  // A 0 is 0.3 µs high then 0.9 µs low; a 1 is 0.7 µs high then 0.6 µs low. Each may be 0.15 µs off:
  // the SK6812 wants 0.3/0.9 and 0.6/0.6, and the WS2812B 0.4/0.85 and 0.8/0.45.
  static constexpr uint16_t zeroHigh = 3, zeroLow = 9, oneHigh = 7, oneLow = 6;
  static constexpr uint32_t timeoutMs = 5;  // 14 LEDs take about 0.6 ms.

  // byteOrder: the strip's, such as "GRBW"
  bool begin(uint8_t pin, const char* byteOrder);
  // Sends one frame, in the strip's channel order. Returns false if the RMT refused it.
  // It's always as long as the longest strip's, dark after the last LED, so lights this Clover was never
  // told of stay dark too.
  bool send(const Frame& frame);
  bool ready() const { return ready_; }

 private:
  uint8_t pin_ = 0;
  uint8_t channel_[4] = {};  // As places in red, green, blue and white
  uint8_t channels_ = 0;
  bool ready_ = false;
  rmt_data_t symbols_[maxLeds * 4 * 8];
};

}  // namespace clover::lights
