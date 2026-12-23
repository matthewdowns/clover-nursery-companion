// What each flower should show, moment to moment: its scene, a cue over it for a few seconds, or the
// glow of a running feed while it's off. Pure logic, so host tests can check it.
//
// Any task may call it. The web layer changes a flower and reads back what it will really show; the
// main loop asks for every plate's target 50 times a second.
#pragma once
#include <stdint.h>
#include <atomic>
#include <mutex>
#include "Pipeline.h"

namespace clover::lights {

enum class Scene : uint8_t { Off, Night, Steady, Breathing };
constexpr const char* sceneChoices = "off|night|steady|breathing";  // In Scene's order, as the API names them

const char* sceneName(Scene scene);

constexpr uint8_t maxFlowers = 2;
enum FlowerMask : uint8_t { leftFlower = 1, rightFlower = 2, bothFlowers = 3 };

// A change to one flower or both. Only what's set in it changes.
struct Change {
  uint8_t flowers = bothFlowers;
  bool hasScene = false, hasColour = false, hasLevel = false, hasTimer = false;
  Scene scene = Scene::Off;
  Rgbw colour;
  uint8_t level = 0;  // Per cent
  uint32_t offInMs = 0;  // 0: no timer
};

struct FlowerView {
  Scene scene = Scene::Off;
  Rgbw colour;
  uint8_t level = 0;
  bool timed = false;
  uint32_t offInMs = 0;
  bool cue = false;      // A cue shows in place of the scene
  bool feeding = false;  // It's off, and glows for a running feed
  uint8_t showing = 0;   // The level it really comes to, once every fade is over
};

struct LightsView {
  uint8_t count = 0;  // Flowers
  FlowerView flower[maxFlowers];
  bool nightLimited = false;
  bool capped = false;
  bool supplyWeak = false;  // The cap in force is under the family's.
};

class Scenes {
 public:
  static constexpr uint32_t fadeMs = 500;
  static constexpr uint32_t breathMs = 6000;    // One slow breath
  static constexpr uint8_t breathLowPercent = 20;
  static constexpr uint32_t dimMs = 60000;      // A timer's last minute: the flower dims away.
  static constexpr uint32_t testStepMs = 1000;  // Each plate shows red, green, blue and white in turn.
  static constexpr uint32_t testFullMs = 3000;  // Then every plate at full, so the cap can be measured.
  static constexpr uint8_t leastLevel = 10;     // Any lower, and gamma leaves nothing to show.
  static constexpr Rgbw warmWhite {0, 0, 0, 255};
  static constexpr Rgbw amber {255, 120, 0, 0};
  static constexpr uint8_t nightLevel = 16;     // About 4 mA in all
  static constexpr uint8_t feedingLevel = 25;

  explicit Scenes(uint8_t plates = 0) { setPlates(plates); }
  // Once, before any other task starts. 0 for a Clover without lights.
  void setPlates(uint8_t plates) { plates_ = plates < maxPlates ? plates : maxPlates; }

  uint8_t plates() const { return plates_; }
  uint8_t flowers() const { return plates_ < maxFlowers ? plates_ : maxFlowers; }
  // Goes up whenever view() has something new to say, besides time passing.
  uint32_t version() const { return version_; }

  void change(const Change& change, uint32_t now);
  // Shows a colour on these flowers for a while, then what was there before.
  void cue(uint8_t flowers, Rgbw colour, uint8_t level, uint32_t ms, uint32_t now);
  LightsView view(uint32_t now) const;

  // For the main loop.
  void setNightLevel(uint8_t percent);
  // While on, a flower that's off when it starts has the night light. It goes off again at the end,
  // unless somebody chose a scene for it meanwhile.
  void keepNight(bool on);
  void setFeeding(uint8_t flowers);  // The flowers for the side in use, or 0
  void setLimits(const Layout& layout, const Limits& limits);
  // Each plate's target now.
  void targets(uint32_t now, Rgbw out[]);

  // For the console: every flower at once, the test, and one plate by itself. A change ends the last two.
  void all(Scene scene, Rgbw colour, uint8_t level, uint32_t now);
  void test(uint32_t now);
  // The other plates keep what they show now.
  bool set(uint8_t plate, Rgbw colour, uint32_t now);
  const char* name() const;

 private:
  enum class Bench : uint8_t { No, Test, Manual };
  struct Flower {
    Scene scene = Scene::Off;
    Rgbw colour = amber;
    uint8_t level = 40;
    Rgbw keptColour;  // From before the night light
    uint8_t keptLevel = 0;
    bool timed = false;
    uint32_t offAt = 0;
    bool byItself = false;  // Quiet hours turned it on.
    bool cue = false;
    Rgbw cueColour;
    uint8_t cueLevel = 0;
    uint32_t cueUntil = 0;
  };

  uint8_t flowerOf(uint8_t plate) const { return plate < (plates_ + 1) / 2 ? 0 : 1; }
  bool feeds(uint8_t flower) const;
  void enter(Flower& flower, Scene scene) const;
  void expire(uint32_t now);
  void fill(uint32_t now, Rgbw out[]);
  void scenes(uint32_t now, Rgbw out[]) const;
  void bench(uint32_t now, Rgbw out[]);

  uint8_t plates_;
  mutable std::mutex lock_;
  std::atomic<uint32_t> version_ {1};
  Flower flowers_[maxFlowers];
  uint8_t nightLevel_ = nightLevel;
  bool keepingNight_ = false;
  uint8_t feeding_ = 0;
  Layout layout_ {};
  Limits limits_ {};
  Bench bench_ = Bench::No;
  Rgbw manual_[maxPlates];
  uint32_t testSince_ = 0;
};

}  // namespace clover::lights
