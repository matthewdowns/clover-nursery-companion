#include "Pipeline.h"
#include <math.h>
#include <string.h>

namespace clover::lights {

Layout layoutOf(const Fitted& fitted, uint8_t nightLimitPercent) {
  uint8_t leds = 0;
  for (uint8_t p = 0; p < fitted.plateCount; ++p) leds += fitted.ledsOnPlate[p];
  return {fitted.plateCount,          fitted.ledsOnPlate,  leds,
          strlen(fitted.byteOrder) == 4, fitted.milliampsPerChannel, fitted.capMilliamps,
          nightLimitPercent};
}

float toDuty(uint8_t level) { return powf(float(level) / 255.0f, gammaExponent); }

float rampBudget(float current, float allowed, float familyCap, uint32_t elapsedMs) {
  if (allowed <= current) return allowed;
  const float next = current + familyCap * float(elapsedMs) / float(budgetRiseMs);
  return next < allowed ? next : allowed;
}

uint16_t estimateMilliamps(const Frame& frame, uint16_t milliampsPerChannel) {
  uint32_t steps = 0;
  for (uint8_t i = 0; i < frame.count; ++i) {
    steps += uint32_t(frame.led[i].r) + frame.led[i].g + frame.led[i].b + frame.led[i].w;
  }
  // Rounded up, so the estimate never flatters the frame.
  return uint16_t((steps * milliampsPerChannel + 254) / 255);
}

Rendered render(const Rgbw plates[], const Layout& layout, const Limits& limits) {
  float duty[maxLeds][4] = {};
  Rendered out;
  float total = 0;
  uint8_t led = 0;
  for (uint8_t p = 0; p < layout.plateCount && p < maxPlates; ++p) {
    const Rgbw& c = plates[p];
    float d[4] = {toDuty(c.r), toDuty(c.g), toDuty(c.b), toDuty(c.w)};
    if (!layout.hasWhite) {
      for (uint8_t ch = 0; ch < 3; ++ch) d[ch] = fminf(1.0f, d[ch] + d[3]);
      d[3] = 0;
    }
    for (uint8_t n = 0; n < layout.ledsOnPlate[p] && led < maxLeds; ++n, ++led) {
      for (uint8_t ch = 0; ch < 4; ++ch) {
        duty[led][ch] = d[ch];
        total += d[ch] * layout.milliampsPerChannel;
      }
    }
  }
  out.frame.count = led;

  // Night limit, then the cap in force, under the ceiling. Each scales the whole frame, so colours keep their hue.
  const float night = float(layout.capMilliamps) * layout.nightLimitPercent / 100.0f;
  if (limits.night && total > night) {
    out.scale = night / total;
    out.nightLimited = true;
  }
  const float cap = limits.capMilliamps < ceilingMilliamps ? limits.capMilliamps : ceilingMilliamps;
  if (total * out.scale > cap) {
    out.scale = cap / total;
    out.capped = true;
  }

  // Whole steps, rounded down, so rounding can't lift the frame over its budget.
  for (uint8_t i = 0; i < out.frame.count; ++i) {
    uint8_t step[4];
    for (uint8_t ch = 0; ch < 4; ++ch) step[ch] = uint8_t(duty[i][ch] * out.scale * 255.0f + 0.0001f);
    out.frame.led[i] = {step[0], step[1], step[2], step[3]};
  }
  out.milliamps = estimateMilliamps(out.frame, layout.milliampsPerChannel);
  return out;
}

}  // namespace clover::lights
