// The flower lights' pipeline, after the scene and the fade:
//   gamma → night limit → current cap → whole PWM steps for the strip.
// The cap is the last step, so nothing upstream can get past it. Pure logic, so host tests can check it.
#pragma once
#include <stdint.h>

namespace clover::lights {

constexpr uint8_t maxLeds = 14;
constexpr uint8_t maxPlates = 4;
// Nothing a board is told lifts the lights past this: the fuse holds 0.25 A in a cool room and less in a warm
// case, and ordinary chargers must cope.
constexpr uint16_t ceilingMilliamps = 150;

struct Rgbw {
  uint8_t r = 0, g = 0, b = 0, w = 0;
  bool operator==(const Rgbw& o) const { return r == o.r && g == o.g && b == o.b && w == o.w; }
  bool operator!=(const Rgbw& o) const { return !(*this == o); }
  bool dark() const { return !(r | g | b | w); }
};

// The lights a board was built with: one kind of LED, on one chain
struct Fitted {
  uint8_t plateCount = 0;                // 0 for a Clover without lights
  uint8_t ledsOnPlate[maxPlates] = {};   // In chain order
  char byteOrder[5] = "";                // The order the strip takes its channels in, such as "GRBW"
  uint16_t milliampsPerChannel = 0;      // One channel at full
  uint16_t capMilliamps = 0;
};

struct Layout {
  uint8_t plateCount;
  const uint8_t* ledsOnPlate;
  uint8_t ledCount;
  bool hasWhite;  // False for RGB strips: white is then mixed from red, green and blue.
  uint16_t milliampsPerChannel;
  uint16_t capMilliamps;  // The family cap
  uint8_t nightLimitPercent;
};

// It points into `fitted`, which has to outlive it.
Layout layoutOf(const Fitted& fitted, uint8_t nightLimitPercent);

struct Limits {
  uint16_t capMilliamps;  // The cap in force: the family cap, less whatever the supply asks.
  bool night;             // The room is dark: hold the lights to the night limit.
};

// What the strip shows: PWM steps per LED, in chain order.
struct Frame {
  Rgbw led[maxLeds];
  uint8_t count = 0;
  bool operator==(const Frame& o) const {
    if (count != o.count) return false;
    for (uint8_t i = 0; i < count; ++i) {
      if (led[i] != o.led[i]) return false;
    }
    return true;
  }
  bool operator!=(const Frame& o) const { return !(*this == o); }
};

struct Rendered {
  Frame frame;
  uint16_t milliamps = 0;  // Estimated, from the PWM steps sent
  bool nightLimited = false;
  bool capped = false;
  float scale = 1;  // What the limits left of each duty
};

constexpr float gammaExponent = 2.2f;
constexpr uint32_t budgetRiseMs = 2000;  // A rising budget takes this long to cover the whole family cap.

// The current budget in force, moved towards what is allowed now. A lower budget applies at once,
// since that is the safe way; a higher one rises gradually, so lifting the night limit or restoring
// the cap brightens the flowers smoothly instead of in one frame.
float rampBudget(float current, float allowed, float familyCap, uint32_t elapsedMs);

// A perceived level (0–255) to the PWM duty that looks like it (0–1).
float toDuty(uint8_t level);
uint16_t estimateMilliamps(const Frame& frame, uint16_t milliampsPerChannel);
// Plate colours, already faded, to what the strip shows.
Rendered render(const Rgbw plates[], const Layout& layout, const Limits& limits);

}  // namespace clover::lights
