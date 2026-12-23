#include "LedStrip.h"
#include <string.h>

namespace clover::lights {

bool LedStrip::begin(uint8_t pin, const char* byteOrder) {
  static constexpr char names[] = "RGBW";
  pin_ = pin;
  for (channels_ = 0; *byteOrder && channels_ < 4; ++byteOrder) {
    if (const char* name = strchr(names, *byteOrder)) channel_[channels_++] = uint8_t(name - names);
  }
  ready_ = rmtInit(pin, RMT_TX_MODE, RMT_MEM_NUM_BLOCKS_2, tickHz) && rmtSetEOT(pin, LOW);
  return ready_;
}

bool LedStrip::send(const Frame& frame) {
  if (!ready_) return false;
  uint8_t bytes[maxLeds * 4] = {};
  size_t n = 0;
  for (uint8_t i = 0; i < frame.count && i < maxLeds; ++i) {
    const uint8_t values[4] = {frame.led[i].r, frame.led[i].g, frame.led[i].b, frame.led[i].w};
    for (uint8_t c = 0; c < channels_; ++c) bytes[n++] = values[channel_[c]];
  }
  rmt_data_t* s = symbols_;
  for (const uint8_t byte : bytes) {
    for (int8_t bit = 7; bit >= 0; --bit, ++s) {
      const bool one = byte & (1 << bit);
      s->level0 = 1;
      s->duration0 = one ? oneHigh : zeroHigh;
      s->level1 = 0;
      s->duration1 = one ? oneLow : zeroLow;
    }
  }
  return rmtWrite(pin_, symbols_, sizeof symbols_ / sizeof symbols_[0], timeoutMs);
}

}  // namespace clover::lights
