#include "Lights.h"
#include "../Device.h"

namespace clover {

using namespace lights;

Lights::Lights()
    : layout_ {device::plateCount,          device::ledsOnPlate,        device::ledCount,
               device::channelCount == 4,   device::milliampsPerChannel, device::capMilliamps,
               device::nightLimitPercent},
      scenes_(device::plateCount) {}

void Lights::tick(uint32_t now, const LightInputs& in) {
  if (started_ && now - lastFrame_ < frameMs) return;
  const uint32_t elapsed = started_ ? now - lastFrame_ : 0;
  started_ = true;
  lastFrame_ = now;

  cap_ = uint16_t(uint32_t(layout_.capMilliamps) * in.capPercent / 100);
  scenes_.setLimits(layout_, {cap_, in.night});
  scenes_.setFeeding(in.feeding);
  Rgbw plates[maxPlates];
  scenes_.targets(now, plates);
  Layout layout = layout_;
  if (in.status.on()) {
    showStatus(in.status, plates);
    if (layout.nightLimitPercent < statusNightPercent) layout.nightLimitPercent = statusNightPercent;
  }
  fader_.set(plates, layout.plateCount, now, Scenes::fadeMs);
  for (uint8_t p = 0; p < layout.plateCount; ++p) plates[p] = fader_.at(p, now);

  const float night = float(layout.capMilliamps) * layout.nightLimitPercent / 100.0f;
  const float allowed = in.night && night < cap_ ? night : float(cap_);
  budget_ = rampBudget(budget_, allowed, layout.capMilliamps, elapsed);
  rendered_ = render(plates, layout, {uint16_t(budget_), in.night});

  if (sentValid_ && rendered_.frame == sent_ && now - lastSend_ < refreshMs) return;
  if (strip_.send(rendered_.frame)) {
    sent_ = rendered_.frame;
    sentValid_ = true;
    lastSend_ = now;
  }
}

void Lights::showStatus(const Glow& status, Rgbw plates[]) const {
  auto dim = [](uint8_t v) { return uint8_t(v * statusLevel / 255); };
  const Rgbw colour {dim(status.colour.r), dim(status.colour.g), dim(status.colour.b), 0};
  // The first half of the chain is the first flower.
  const uint8_t lit = status.oneFlower ? (layout_.plateCount + 1) / 2 : layout_.plateCount;
  for (uint8_t p = 0; p < layout_.plateCount; ++p) plates[p] = p < lit ? colour : Rgbw();
}

uint8_t Lights::levelPercent() const {
  if (!lit()) return 0;
  const uint32_t percent = (uint32_t(rendered_.milliamps) * 100 + layout_.capMilliamps - 1) / layout_.capMilliamps;
  return uint8_t(percent > 100 ? 100 : percent);
}

}  // namespace clover
