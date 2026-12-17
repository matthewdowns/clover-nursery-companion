#include "Lights.h"
#include "../Device.h"

namespace clover {

using namespace lights;

Lights::Lights()
    : layout_ {device::plateCount,          device::ledsOnPlate,        device::ledCount,
               device::channelCount == 4,   device::milliampsPerChannel, device::capMilliamps,
               device::nightLimitPercent},
      scenes_(device::plateCount) {}

bool Lights::begin(uint8_t pin, SupplyReader supplyNow) {
  supplyNow_ = supplyNow;
  return strip_.begin(pin);
}

void Lights::tick(uint32_t now, const LightInputs& in) {
  if (started_ && now - lastFrame_ < frameMs) return;
  const uint32_t elapsed = started_ ? now - lastFrame_ : 0;
  started_ = true;
  lastFrame_ = now;
  now_ = now;

  Rgbw targets[maxPlates];
  scenes_.targets(now, targets);
  fader_.set(targets, layout_.plateCount, now, Scenes::fadeMs);
  Rgbw faded[maxPlates];
  showing(faded);
  cap_ = uint16_t(uint32_t(layout_.capMilliamps) * in.capPercent / 100);
  const float night = float(layout_.capMilliamps) * layout_.nightLimitPercent / 100.0f;
  const float allowed = in.night && night < cap_ ? night : float(cap_);
  budget_ = rampBudget(budget_, allowed, layout_.capMilliamps, elapsed);
  rendered_ = render(faded, layout_, {uint16_t(budget_), in.night});

  // With the LED supply dead, the data line stays low. The LEDs come back dark, so the fade
  // starts again from dark, and the budget from nothing.
  live_ = (in.supply == Supply::Good || in.supply == Supply::Weak) &&
          (!supplyNow_ || supplyNow_() >= SupplyConfig().offMv);
  if (!live_) {
    fader_.reset();
    budget_ = 0;
    sentValid_ = false;
    return;
  }
  if (sentValid_ && rendered_.frame == sent_ && now - lastSend_ < refreshMs) return;
  if (strip_.send(rendered_.frame)) {
    sent_ = rendered_.frame;
    sentValid_ = true;
    lastSend_ = now;
  }
}

void Lights::showing(Rgbw out[]) const {
  for (uint8_t p = 0; p < layout_.plateCount; ++p) out[p] = fader_.at(p, now_);
}

uint8_t Lights::levelPercent() const {
  if (!lit()) return 0;
  const uint32_t percent = (uint32_t(rendered_.milliamps) * 100 + layout_.capMilliamps - 1) / layout_.capMilliamps;
  return uint8_t(percent > 100 ? 100 : percent);
}

}  // namespace clover
