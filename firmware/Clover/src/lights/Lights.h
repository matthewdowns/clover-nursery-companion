// The flower lights: scene, or the status when asked → fade (50 Hz) → gamma → night limit → current cap → LEDs.
// They start dark.
#pragma once
#include <stdint.h>
#include "../status/StatusLight.h"
#include "Fader.h"
#include "LedStrip.h"
#include "Pipeline.h"
#include "Scenes.h"

namespace clover {

struct LightInputs {
  uint8_t capPercent;  // Of the family cap, from the supply monitor
  bool night;          // The room is dark, or it's quiet hours: the night limit applies.
  uint8_t feeding;     // The flowers for the side in use (FlowerMask), or 0
  Glow status;         // Shown in place of the scene while it's on
};

class Lights {
 public:
  static constexpr uint32_t frameMs = 20;      // 50 Hz
  static constexpr uint32_t refreshMs = 1000;  // Unchanged frames are sent again, so a corrupted one fixes itself.

  static constexpr uint8_t statusLevel = 110;  // Of 255: easy to see up close, and gentle.
  // The least night limit while the status shows. Any dimmer, and its colours can't be told apart.
  static constexpr uint8_t statusNightPercent = 7;

  // fitted: what this Clover was built with, for as long as it runs. Before any other task starts.
  bool begin(uint8_t pin, const lights::Fitted& fitted);
  void tick(uint32_t now, const LightInputs& in);

  lights::Scenes& scenes() { return scenes_; }
  void setNightLimit(uint8_t percentOfCap) { layout_.nightLimitPercent = percentOfCap; }
  const lights::Rendered& rendered() const { return rendered_; }
  const lights::Layout& layout() const { return layout_; }
  uint16_t capInForce() const { return cap_; }
  bool lit() const { return rendered_.milliamps > 0; }
  // The flowers' current as a share of the family cap. Light readings only count below 8 %.
  uint8_t levelPercent() const;
  bool ready() const { return strip_.ready(); }

 private:
  void showStatus(const Glow& status, lights::Rgbw plates[]) const;

  lights::Layout layout_ {};
  lights::Scenes scenes_;
  lights::Fader fader_;
  lights::LedStrip strip_;
  lights::Rendered rendered_;
  lights::Frame sent_;
  bool started_ = false;
  bool sentValid_ = false;
  uint16_t cap_ = 0;
  float budget_ = 0;  // mA allowed this frame: the night limit and the cap, rising gradually
  uint32_t lastFrame_ = 0;
  uint32_t lastSend_ = 0;
};

}  // namespace clover
