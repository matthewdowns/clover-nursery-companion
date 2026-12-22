// What the VOC index has learned, saved with the time so an old one is never used: after a power cut
// or an update the index carries on, but the room may have changed during a longer gap.
#pragma once
#include <stddef.h>
#include <stdint.h>
#include "../core/StateStore.h"

namespace clover {

struct VocSave {
  static constexpr uint32_t everyMs = 5UL * 60 * 1000;
  static constexpr uint32_t gapMaxS = 10 * 60;  // As Sensirion allows
  static constexpr size_t textSize = 32;

  uint32_t utc = 0;
  VocState state;

  // Whether it may be used now. A phone's time isn't enough: it could be from anywhere.
  bool fresh(const TimeKeeper& time, uint32_t now) const;
  void write(char (&out)[textSize]) const;
  static bool read(const char* text, VocSave& out);

  bool load();
  bool save() const;
};

}  // namespace clover
