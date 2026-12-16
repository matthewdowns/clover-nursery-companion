#include "Button.h"

namespace clover {

ButtonEvent Button::update(bool down, uint32_t now) {
  if (down != raw_) {
    raw_ = down;
    rawSince_ = now;
  }

  if (raw_ != stable_ && now - rawSince_ >= debounceMs) {
    stable_ = raw_;
    if (stable_) {
      pressedAt_ = now;
      stage_ = 0;
      return ButtonEvent::None;
    }
    if (stage_ == 0) return ButtonEvent::Press;
    if (stage_ == 1) return ButtonEvent::HoldCancelled;
    return ButtonEvent::None;
  }

  if (!stable_) return ButtonEvent::None;
  uint32_t held = now - pressedAt_;
  if (stage_ == 0 && held >= warnMs) {
    stage_ = 1;
    return ButtonEvent::HoldStarted;
  }
  if (stage_ == 1 && held >= holdMs) {
    stage_ = 2;
    return ButtonEvent::Held;
  }
  return ButtonEvent::None;
}

}  // namespace clover
