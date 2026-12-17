#include "Scenes.h"
#include <math.h>

namespace clover::lights {

namespace {
constexpr float pi = 3.14159265f;  // M_PI isn't standard C++.
}  // namespace

const char* sceneName(Scene scene) {
  switch (scene) {
    case Scene::Off: return "off";
    case Scene::NightLight: return "night light";
    case Scene::Steady: return "steady colour";
    case Scene::Breathing: return "slow breathing";
    case Scene::Test: return "test";
    case Scene::Manual: return "set by plate";
  }
  return "unknown";
}

bool Scenes::set(uint8_t plate, Rgbw colour, const Rgbw showing[]) {
  if (plate >= plates_) return false;
  if (scene_ != Scene::Manual) {
    for (uint8_t p = 0; p < plates_; ++p) manual_[p] = showing[p];
    scene_ = Scene::Manual;
  }
  manual_[plate] = colour;
  return true;
}

void Scenes::targets(uint32_t now, Rgbw out[]) {
  for (uint8_t p = 0; p < plates_; ++p) out[p] = Rgbw();
  switch (scene_) {
    case Scene::Off: return;
    case Scene::NightLight:
      for (uint8_t p = 0; p < plates_; ++p) out[p] = nightLight;
      return;
    case Scene::Steady:
      for (uint8_t p = 0; p < plates_; ++p) out[p] = colour_;
      return;
    case Scene::Breathing: {
      // From 20 % to full and back, along a cosine, so it never jerks at either end.
      const float phase = float(now % period_) / float(period_);
      const float low = breathLowPercent / 100.0f;
      const float level = low + (1 - low) * (1 - cosf(2 * pi * phase)) / 2;
      auto scaled = [level](uint8_t v) { return uint8_t(float(v) * level + 0.5f); };
      const Rgbw c {scaled(colour_.r), scaled(colour_.g), scaled(colour_.b), scaled(colour_.w)};
      for (uint8_t p = 0; p < plates_; ++p) out[p] = c;
      return;
    }
    case Scene::Test: {
      const uint32_t t = now - since_;
      const uint32_t perPlate = 4 * testStepMs;
      const uint32_t step = t / testStepMs;
      if (t < plates_ * perPlate) {
        const uint8_t plate = uint8_t(t / perPlate);
        static const Rgbw channels[4] = {{255, 0, 0, 0}, {0, 255, 0, 0}, {0, 0, 255, 0}, {0, 0, 0, 255}};
        out[plate] = channels[step % 4];
      } else if (t < plates_ * perPlate + testFullMs) {
        for (uint8_t p = 0; p < plates_; ++p) out[p] = {255, 255, 255, 255};
      } else {
        scene_ = Scene::Off;
      }
      return;
    }
    case Scene::Manual:
      for (uint8_t p = 0; p < plates_; ++p) out[p] = manual_[p];
      return;
  }
}

}  // namespace clover::lights
