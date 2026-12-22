#include "SupplyMonitor.h"

namespace clover {

void SupplyMonitor::begin(bool afterBrownout, uint32_t now) {
  if (!afterBrownout) return;
  weak_ = true;
  lastWeak_ = now;
  lastStep_ = now;
  cap_ = cfg_.weakCap;
}

void SupplyMonitor::sample(uint16_t pinMv, uint32_t now, bool ledsLit) {
  samples_[next_] = supplyFromPin(pinMv);
  next_ = (next_ + 1) % window;
  if (filled_ < window) ++filled_;

  uint32_t sum = 0;
  uint16_t least = UINT16_MAX;
  for (uint8_t i = 0; i < filled_; ++i) {
    sum += samples_[i];
    if (samples_[i] < least) least = samples_[i];
  }
  average_ = uint16_t(sum / filled_);

  // With the divider unconnected, or while the window still holds readings from then,
  // the average says nothing about the charger.
  if (least < cfg_.leastMv) return;
  if (average_ < lowest_) lowest_ = average_;

  if (average_ < cfg_.goodMv) {
    if (!weak_ || cap_ > cfg_.weakCap) {
      if (cap_ > cfg_.weakCap) cap_ = cfg_.weakCap;
      lastStep_ = now;
    }
    weak_ = true;
    lastWeak_ = now;
    if (ledsLit && average_ < cfg_.sagMv && cap_ > cfg_.minCap && now - lastStep_ >= cfg_.stepMs) {
      cap_ = cap_ - cfg_.minCap > cfg_.stepCap ? cap_ - cfg_.stepCap : cfg_.minCap;
      lastStep_ = now;
    }
    return;
  }

  if (weak_ && now - lastWeak_ >= cfg_.recoverMs) {
    weak_ = false;
    cap_ = 100;
  }
}

Supply SupplyMonitor::state() const {
  if (!filled_) return Supply::Unknown;
  if (average_ < cfg_.leastMv) return Supply::Unmeasured;
  return weak_ ? Supply::Weak : Supply::Good;
}

}  // namespace clover
