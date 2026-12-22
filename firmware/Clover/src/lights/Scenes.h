// The core scenes: what each plate should show, moment to moment. The web stage builds its own
// scenes from these. Pure logic, so host tests can check it.
#pragma once
#include <stdint.h>
#include "Pipeline.h"

namespace clover::lights {

enum class Scene : uint8_t { Off, NightLight, Steady, Breathing, Test, Manual };

const char* sceneName(Scene scene);

class Scenes {
 public:
  static constexpr uint32_t fadeMs = 500;
  static constexpr uint32_t breathMs = 6000;    // One slow breath; never quicker than 4 s.
  static constexpr uint32_t minBreathMs = 4000;
  static constexpr uint8_t breathLowPercent = 20;
  static constexpr uint32_t testStepMs = 1000;  // Each plate shows red, green, blue and white in turn.
  static constexpr uint32_t testFullMs = 3000;  // Then every plate at full, so the cap can be measured.
  static constexpr Rgbw nightLight {0, 0, 0, 40};  // Low warm white, about 4 mA in all

  explicit Scenes(uint8_t plates) : plates_(plates < maxPlates ? plates : maxPlates) {}

  void off() { scene_ = Scene::Off; }
  void night() { scene_ = Scene::NightLight; }
  void steady(Rgbw colour) {
    scene_ = Scene::Steady;
    colour_ = colour;
  }
  void breathe(Rgbw colour, uint32_t periodMs = breathMs) {
    scene_ = Scene::Breathing;
    colour_ = colour;
    period_ = periodMs < minBreathMs ? minBreathMs : periodMs;
  }
  void test(uint32_t now) {
    scene_ = Scene::Test;
    since_ = now;
  }
  // One plate's colour. The others keep what the scene shows now.
  bool set(uint8_t plate, Rgbw colour, uint32_t now);

  Scene scene() const { return scene_; }
  uint8_t plates() const { return plates_; }
  // Each plate's target now. The test scene ends itself by turning off.
  void targets(uint32_t now, Rgbw out[]);

 private:
  uint8_t plates_;
  Scene scene_ = Scene::Off;
  Rgbw colour_;
  Rgbw manual_[maxPlates];
  uint32_t period_ = breathMs;
  uint32_t since_ = 0;
};

}  // namespace clover::lights
