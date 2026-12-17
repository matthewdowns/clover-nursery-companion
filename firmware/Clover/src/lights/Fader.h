// Fades each plate from what it shows towards its target, so nothing ever jumps.
// Pure logic, so host tests can check it.
#pragma once
#include <stdint.h>
#include "Pipeline.h"

namespace clover::lights {

class Fader {
 public:
  static constexpr uint32_t minMs = 300;  // The shortest fade: no change is ever quicker.

  // Starts a fade to `targets` from wherever each plate is now, unless that is already the target.
  void set(const Rgbw targets[], uint8_t count, uint32_t now, uint32_t ms) {
    if (ms < minMs) ms = minMs;
    for (uint8_t p = 0; p < count && p < maxPlates; ++p) {
      if (targets[p] == target_[p]) continue;
      from_[p] = at(p, now);
      target_[p] = targets[p];
      since_[p] = now;
      ms_[p] = ms;
    }
  }

  Rgbw at(uint8_t plate, uint32_t now) const {
    const uint32_t t = now - since_[plate];
    if (t >= ms_[plate]) return target_[plate];
    const float k = float(t) / float(ms_[plate]);
    auto mix = [k](uint8_t a, uint8_t b) { return uint8_t(float(a) + (float(b) - float(a)) * k + 0.5f); };
    const Rgbw& a = from_[plate];
    const Rgbw& b = target_[plate];
    return {mix(a.r, b.r), mix(a.g, b.g), mix(a.b, b.b), mix(a.w, b.w)};
  }

  // Every plate dark at once, with no fade: for when the LEDs have lost power and are dark anyway.
  void reset() {
    for (uint8_t p = 0; p < maxPlates; ++p) {
      from_[p] = target_[p] = Rgbw();
      ms_[p] = 0;
    }
  }

  bool settled(uint32_t now) const {
    for (uint8_t p = 0; p < maxPlates; ++p) {
      if (now - since_[p] < ms_[p]) return false;
    }
    return true;
  }

 private:
  Rgbw from_[maxPlates];
  Rgbw target_[maxPlates];
  uint32_t since_[maxPlates] {};
  uint32_t ms_[maxPlates] {};
};

}  // namespace clover::lights
