#include "LedStrip.h"
#include "../Device.h"

namespace clover::lights {

bool LedStrip::begin(uint8_t pin) {
  pin_ = pin;
  ready_ = rmtInit(pin, RMT_TX_MODE, RMT_MEM_NUM_BLOCKS_1, tickHz) && rmtSetEOT(pin, LOW);
  return ready_;
}

bool LedStrip::send(const Frame& frame) {
  if (!ready_) return false;
  size_t n = 0;
  for (uint8_t i = 0; i < frame.count && i < maxLeds; ++i) {
    const uint8_t values[4] = {frame.led[i].r, frame.led[i].g, frame.led[i].b, frame.led[i].w};
    for (uint8_t c = 0; c < device::channelCount; ++c) {
      const uint8_t byte = values[device::channelOrder[c]];
      for (int8_t bit = 7; bit >= 0; --bit) {
        const bool one = byte & (1 << bit);
        rmt_data_t& s = symbols_[n++];
        s.level0 = 1;
        s.duration0 = one ? oneHigh : zeroHigh;
        s.level1 = 0;
        s.duration1 = one ? oneLow : zeroLow;
      }
    }
  }
  return n == 0 || rmtWrite(pin_, symbols_, n, timeoutMs);
}

}  // namespace clover::lights
