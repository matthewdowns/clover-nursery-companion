#include "Scenes.h"
#include <math.h>

namespace clover::lights {

namespace {

constexpr float pi = 3.14159265f;  // M_PI isn't standard C++.

Rgbw scaled(Rgbw c, float share) {
  auto one = [share](uint8_t v) { return uint8_t(float(v) * share + 0.5f); };
  return {one(c.r), one(c.g), one(c.b), one(c.w)};
}

bool past(uint32_t now, uint32_t when) { return int32_t(now - when) >= 0; }

}  // namespace

const char* sceneName(Scene scene) {
  switch (scene) {
    case Scene::Off: return "off";
    case Scene::Night: return "night light";
    case Scene::Steady: return "steady colour";
    case Scene::Breathing: return "slow breathing";
  }
  return "unknown";
}

Scenes::Scenes(uint8_t plates) : plates_(plates < maxPlates ? plates : maxPlates) {}

// The night light has its own colour and level. A flower's own come back after it.
void Scenes::enter(Flower& flower, Scene scene) const {
  const bool was = flower.scene == Scene::Night;
  if (scene == Scene::Night) {
    if (!was) {
      flower.keptColour = flower.colour;
      flower.keptLevel = flower.level;
    }
    flower.colour = warmWhite;
    flower.level = nightLevel_;
  } else if (was) {
    flower.colour = flower.keptColour;
    flower.level = flower.keptLevel;
  }
  flower.scene = scene;
}

void Scenes::change(const Change& change, uint32_t now) {
  std::lock_guard<std::mutex> hold(lock_);
  bench_ = Bench::No;
  for (uint8_t i = 0; i < flowers(); ++i) {
    if (!(change.flowers >> i & 1)) continue;
    Flower& flower = flowers_[i];
    if (change.hasScene) {
      flower.byItself = false;
      enter(flower, change.scene);
    }
    if (change.hasColour) flower.colour = change.colour;
    if (change.hasLevel) flower.level = change.level;
    if (change.hasTimer) {
      flower.timed = change.offInMs != 0;
      flower.offAt = now + change.offInMs;
    }
    if (flower.scene == Scene::Off) flower.timed = false;
  }
  ++version_;
}

void Scenes::cue(uint8_t flowers, Rgbw colour, uint8_t level, uint32_t ms, uint32_t now) {
  std::lock_guard<std::mutex> hold(lock_);
  for (uint8_t i = 0; i < this->flowers(); ++i) {
    if (!(flowers >> i & 1)) continue;
    flowers_[i].cue = true;
    flowers_[i].cueColour = colour;
    flowers_[i].cueLevel = level;
    flowers_[i].cueUntil = now + ms;
  }
  ++version_;
}

void Scenes::setNightLevel(uint8_t percent) {
  std::lock_guard<std::mutex> hold(lock_);
  if (percent == nightLevel_) return;
  nightLevel_ = percent;
  for (Flower& flower : flowers_) {
    if (flower.scene == Scene::Night) flower.level = percent;
  }
  ++version_;
}

void Scenes::keepNight(bool on) {
  std::lock_guard<std::mutex> hold(lock_);
  if (on == keepingNight_) return;
  keepingNight_ = on;
  for (Flower& flower : flowers_) {
    if (on && flower.scene == Scene::Off) {
      enter(flower, Scene::Night);
      flower.byItself = true;
    } else if (!on && flower.byItself) {
      enter(flower, Scene::Off);
      flower.timed = flower.byItself = false;
    }
  }
  ++version_;
}

void Scenes::setFeeding(uint8_t flowers) {
  std::lock_guard<std::mutex> hold(lock_);
  if (flowers == feeding_) return;
  feeding_ = flowers;
  ++version_;
}

void Scenes::setLimits(const Layout& layout, const Limits& limits) {
  std::lock_guard<std::mutex> hold(lock_);
  if (limits.capMilliamps == limits_.capMilliamps && limits.night == limits_.night &&
      layout.nightLimitPercent == layout_.nightLimitPercent) {
    return;
  }
  layout_ = layout;
  limits_ = limits;
  ++version_;
}

// A build with one plate has one flower for either side.
bool Scenes::feeds(uint8_t flower) const { return flowers() == 1 ? feeding_ != 0 : feeding_ >> flower & 1; }

LightsView Scenes::view(uint32_t now) const {
  std::lock_guard<std::mutex> hold(lock_);
  LightsView view;
  view.count = flowers();
  Rgbw settled[maxPlates];
  uint8_t level[maxFlowers] = {};
  for (uint8_t i = 0; i < view.count; ++i) {
    const Flower& flower = flowers_[i];
    FlowerView& out = view.flower[i];
    out.scene = flower.scene;
    out.colour = flower.colour;
    out.level = flower.level;
    out.timed = flower.timed;
    if (flower.timed && !past(now, flower.offAt)) out.offInMs = flower.offAt - now;
    out.cue = flower.cue && !past(now, flower.cueUntil);
    out.feeding = !out.cue && flower.scene == Scene::Off && feeds(i);
    Rgbw colour = flower.colour;
    level[i] = flower.scene == Scene::Off ? 0 : flower.level;
    if (out.cue) {
      colour = flower.cueColour;
      level[i] = flower.cueLevel;
    } else if (out.feeding) {
      colour = amber;
      level[i] = feedingLevel;
    }
    for (uint8_t p = 0; p < plates_; ++p) {
      if (flowerOf(p) == i) settled[p] = scaled(colour, level[i] / 100.0f);
    }
  }
  if (!layout_.ledsOnPlate) return view;  // Before the first frame
  const Rendered rendered = render(settled, layout_, limits_);
  view.nightLimited = rendered.nightLimited;
  view.capped = rendered.capped;
  view.supplyWeak = limits_.capMilliamps < layout_.capMilliamps;
  const float share = powf(rendered.scale, 1 / gammaExponent);
  uint8_t led = 0;
  for (uint8_t p = 0; p < plates_; ++p) {
    const uint8_t flower = flowerOf(p);
    // A light held down to no whole step isn't showing.
    if (!rendered.frame.led[led].dark()) view.flower[flower].showing = uint8_t(level[flower] * share + 0.5f);
    led += layout_.ledsOnPlate[p];
  }
  return view;
}

void Scenes::expire(uint32_t now) {
  for (Flower& flower : flowers_) {
    if (flower.timed && past(now, flower.offAt)) {
      enter(flower, Scene::Off);
      flower.timed = flower.byItself = false;
      ++version_;
    }
    if (flower.cue && past(now, flower.cueUntil)) {
      flower.cue = false;
      ++version_;
    }
  }
}

void Scenes::scenes(uint32_t now, Rgbw out[]) const {
  // From 20 % to full and back, along a cosine, so it never jerks at either end.
  const float low = breathLowPercent / 100.0f;
  const float breath = low + (1 - low) * (1 - cosf(2 * pi * float(now % breathMs) / float(breathMs))) / 2;
  for (uint8_t p = 0; p < plates_; ++p) {
    const uint8_t i = flowerOf(p);
    const Flower& flower = flowers_[i];
    if (flower.cue) {
      out[p] = scaled(flower.cueColour, flower.cueLevel / 100.0f);
    } else if (flower.scene != Scene::Off) {
      float share = flower.level / 100.0f;
      if (flower.scene == Scene::Breathing) share *= breath;
      if (flower.timed && flower.offAt - now < dimMs) share *= float(flower.offAt - now) / float(dimMs);
      out[p] = scaled(flower.colour, share);
    } else {
      out[p] = feeds(i) ? scaled(amber, feedingLevel / 100.0f) : Rgbw();
    }
  }
}

void Scenes::bench(uint32_t now, Rgbw out[]) {
  if (bench_ == Bench::Manual) {
    for (uint8_t p = 0; p < plates_; ++p) out[p] = manual_[p];
    return;
  }
  const uint32_t t = now - testSince_;
  const uint32_t perPlate = 4 * testStepMs;
  for (uint8_t p = 0; p < plates_; ++p) out[p] = Rgbw();
  if (t < plates_ * perPlate) {
    static const Rgbw channels[4] = {{255, 0, 0, 0}, {0, 255, 0, 0}, {0, 0, 255, 0}, {0, 0, 0, 255}};
    out[t / perPlate] = channels[t / testStepMs % 4];
  } else if (t < plates_ * perPlate + testFullMs) {
    for (uint8_t p = 0; p < plates_; ++p) out[p] = {255, 255, 255, 255};
  } else {
    bench_ = Bench::No;
  }
}

void Scenes::targets(uint32_t now, Rgbw out[]) {
  std::lock_guard<std::mutex> hold(lock_);
  fill(now, out);
}

void Scenes::fill(uint32_t now, Rgbw out[]) {
  expire(now);
  if (bench_ != Bench::No) bench(now, out);
  if (bench_ == Bench::No) scenes(now, out);
}

void Scenes::all(Scene scene, Rgbw colour, uint8_t level, uint32_t now) {
  Change all;
  all.hasScene = all.hasTimer = true;
  all.hasColour = all.hasLevel = scene == Scene::Steady || scene == Scene::Breathing;
  all.scene = scene;
  all.colour = colour;
  all.level = level;
  change(all, now);
}

void Scenes::test(uint32_t now) {
  all(Scene::Off, {}, 0, now);
  std::lock_guard<std::mutex> hold(lock_);
  bench_ = Bench::Test;
  testSince_ = now;
}

bool Scenes::set(uint8_t plate, Rgbw colour, uint32_t now) {
  if (plate >= plates_) return false;
  std::lock_guard<std::mutex> hold(lock_);
  if (bench_ != Bench::Manual) fill(now, manual_);
  bench_ = Bench::Manual;
  manual_[plate] = colour;
  return true;
}

const char* Scenes::name() const {
  std::lock_guard<std::mutex> hold(lock_);
  if (bench_ != Bench::No) return bench_ == Bench::Test ? "test" : "set by plate";
  if (flowers() == 2 && flowers_[0].scene != flowers_[1].scene) return "a different scene on each";
  return sceneName(flowers_[0].scene);
}

}  // namespace clover::lights
