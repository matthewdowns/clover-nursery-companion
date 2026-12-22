// The service button, which is the XIAO's own Boot button: debounced, with a short press and a 10-second hold.
// Pure logic: the caller passes in the pin level and the time.
#pragma once
#include <stdint.h>

namespace clover {

enum class ButtonEvent : uint8_t {
  None,
  Press,          // Released before the hold warning: show the status.
  HoldStarted,    // Held for 5 s: tell the technician to keep holding.
  Held,           // Held for 10 s: start the setup hotspot.
  HoldCancelled,  // Released between 5 and 10 s.
};

class Button {
 public:
  static constexpr uint32_t debounceMs = 30;
  static constexpr uint32_t warnMs = 5000;
  static constexpr uint32_t holdMs = 10000;

  ButtonEvent update(bool down, uint32_t now);
  bool down() const { return stable_; }
  uint32_t heldFor(uint32_t now) const { return stable_ ? now - pressedAt_ : 0; }

 private:
  bool raw_ = false;
  bool stable_ = false;
  uint32_t rawSince_ = 0;
  uint32_t pressedAt_ = 0;
  uint8_t stage_ = 0;  // 0 pressed, 1 warned, 2 held
};

}  // namespace clover
