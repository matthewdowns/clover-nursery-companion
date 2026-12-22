// The flower lights: scene → fade (50 Hz) → gamma → night limit → current cap → LEDs.
// They start dark, and nothing is sent while the LED supply is dead.
#pragma once
#include <stdint.h>
#include "../power/SupplyMonitor.h"
#include "Fader.h"
#include "LedStrip.h"
#include "Pipeline.h"
#include "Scenes.h"

namespace clover {

struct LightInputs {
  Supply supply;
  uint8_t capPercent;  // Of the family cap, from the supply monitor
  bool night;          // The room is dark, or it's quiet hours: the night limit applies.
};

class Lights {
 public:
  static constexpr uint32_t frameMs = 20;      // 50 Hz
  static constexpr uint32_t refreshMs = 1000;  // Unchanged frames are sent again, so a corrupted one fixes itself.

  using SupplyReader = uint16_t (*)();  // The LED supply in millivolts, read now

  Lights();
  // The supply is read again just before each frame: the supply monitor's average takes most of
  // a second to see the switch go off, and a frame sent into unpowered LEDs can light the first
  // one through its data pin.
  bool begin(uint8_t pin, SupplyReader supplyNow);
  void tick(uint32_t now, const LightInputs& in);

  lights::Scenes& scenes() { return scenes_; }
  void setNightLimit(uint8_t percentOfCap) { layout_.nightLimitPercent = percentOfCap; }
  // What each plate shows now, after fading and before gamma.
  void showing(lights::Rgbw out[]) const;
  const lights::Rendered& rendered() const { return rendered_; }
  const lights::Layout& layout() const { return layout_; }
  uint16_t capInForce() const { return cap_; }
  bool live() const { return live_; }
  bool lit() const { return live_ && rendered_.milliamps > 0; }
  // The flowers' current as a share of the family cap. Light readings only count below 5 %.
  uint8_t levelPercent() const;
  bool ready() const { return strip_.ready(); }

 private:
  lights::Layout layout_;
  lights::Scenes scenes_;
  lights::Fader fader_;
  lights::LedStrip strip_;
  SupplyReader supplyNow_ = nullptr;
  lights::Rendered rendered_;
  lights::Frame sent_;
  bool started_ = false;
  bool sentValid_ = false;
  bool live_ = false;
  uint16_t cap_ = 0;
  float budget_ = 0;  // mA allowed this frame: the night limit and the cap, rising gradually
  uint32_t lastFrame_ = 0;
  uint32_t lastSend_ = 0;
  uint32_t now_ = 0;
};

}  // namespace clover
