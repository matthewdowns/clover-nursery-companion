// Host tests for the flower lights' logic: gamma, the night limit and current cap, fades and scenes.
// c++ -std=c++17 -Ifirmware/Clover/src tests/v2/lights.cpp firmware/Clover/src/lights/Pipeline.cpp
//     firmware/Clover/src/lights/Scenes.cpp -o v2-lights-test
#include <assert.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "lights/Fader.h"
#include "lights/Pipeline.h"
#include "lights/Scenes.h"

using namespace clover::lights;

static const uint8_t twoByTwo[] = {2, 2};
static const uint8_t fourByTwo[] = {2, 2, 2, 2};
static const Layout standard {2, twoByTwo, 4, true, 9, 150, 10};

static bool near(float a, float b, float within) { return fabsf(a - b) <= within; }

static void gammaTests() {
  assert(toDuty(0) == 0 && toDuty(255) == 1);
  assert(near(toDuty(128), powf(128 / 255.0f, 2.2f), 1e-6f));
  for (int v = 1; v < 256; ++v) assert(toDuty(uint8_t(v)) > toDuty(uint8_t(v - 1)));
}

static void renderTests() {
  const Rgbw off[2] {};
  Rendered r = render(off, standard, {150, false});
  assert(r.frame.count == 4 && r.milliamps == 0 && !r.capped && !r.nightLimited);

  // One plate red at full: both its LEDs, 9 mA each.
  const Rgbw red[2] = {{255, 0, 0, 0}, {}};
  r = render(red, standard, {150, false});
  assert(r.frame.led[0] == (Rgbw {255, 0, 0, 0}) && r.frame.led[1] == r.frame.led[0]);
  assert(r.frame.led[2].dark() && r.frame.led[3].dark() && r.milliamps == 18);

  // Every channel at full is 144 mA: under the default cap, held to a halved one.
  const Rgbw full[4] = {{255, 255, 255, 255}, {255, 255, 255, 255}, {255, 255, 255, 255}, {255, 255, 255, 255}};
  r = render(full, standard, {150, false});
  assert(r.milliamps == 144 && !r.capped);
  r = render(full, standard, {75, false});
  assert(r.capped && r.milliamps <= 75 && r.milliamps > 69);
  assert(r.frame.led[0].r == r.frame.led[0].w && r.frame.led[3] == r.frame.led[0]);

  // Dark room: the night limit holds it to 10 % of the family cap, and a lower cap still wins.
  r = render(full, standard, {150, true});
  assert(r.nightLimited && !r.capped && r.milliamps <= 15 && r.milliamps > 12);
  r = render(full, standard, {12, true});
  assert(r.capped && r.milliamps <= 12);

  // Eight LEDs at full would draw 480 mA. The cap holds them, and keeps each colour's hue.
  const Layout eight {4, fourByTwo, 8, true, 15, 150, 10};
  r = render(full, eight, {150, false});
  assert(r.capped && r.milliamps <= 150 && r.milliamps > 135 && r.frame.count == 8);
  const Rgbw orange[4] = {{255, 128, 0, 0}, {255, 128, 0, 0}, {255, 128, 0, 0}, {255, 128, 0, 0}};
  const Rendered free = render(orange, {4, fourByTwo, 8, true, 9, 150, 10}, {150, false});
  const Rendered held = render(orange, eight, {60, false});
  assert(!free.capped && held.capped && held.milliamps <= 60);
  const float before = float(free.frame.led[0].g) / free.frame.led[0].r;
  const float after = float(held.frame.led[0].g) / held.frame.led[0].r;
  assert(near(before, after, 0.05f));

  // An RGB strip has no white channel: white is mixed from red, green and blue.
  const Layout rgb {2, twoByTwo, 4, false, 15, 150, 10};
  const Rgbw white[2] = {{0, 0, 0, 255}, {}};
  r = render(white, rgb, {150, false});
  assert(r.frame.led[0] == (Rgbw {255, 255, 255, 0}));

  // Whatever a board was told, its lights stay under the ceiling. Without lights there's nothing to send.
  r = render(full, {4, fourByTwo, 8, true, 15, 5000, 100}, {5000, true});
  assert(r.capped && r.milliamps <= ceilingMilliamps && r.milliamps > ceilingMilliamps - 15);
  const Fitted none;
  r = render(full, layoutOf(none, 7), {150, false});
  assert(r.frame.count == 0 && r.milliamps == 0);
  const Fitted jewels {4, {1, 6, 1, 6}, "GRB", 18, 150};
  const Layout layout = layoutOf(jewels, 7);
  assert(layout.plateCount == 4 && layout.ledCount == 14 && !layout.hasWhite && layout.ledsOnPlate[1] == 6);

  // Whatever the colours and limits, the frame never draws more than its budget.
  srand(7);
  for (int i = 0; i < 5000; ++i) {
    Rgbw plates[4];
    for (Rgbw& p : plates) p = {uint8_t(rand()), uint8_t(rand()), uint8_t(rand()), uint8_t(rand())};
    const uint16_t cap = uint16_t(rand() % 300);
    const bool night = rand() % 2;
    const Rendered x = render(plates, eight, {cap, night});
    assert(x.milliamps <= cap && x.milliamps <= ceilingMilliamps);
    if (night) assert(x.milliamps <= 15);
    assert(x.milliamps == estimateMilliamps(x.frame, 15));
  }
}

static void budgetTests() {
  // Down at once; up by the whole family cap over 2 s, never past what is allowed.
  assert(rampBudget(240, 10, 250, 20) == 10);
  assert(near(rampBudget(10, 250, 250, 20), 12.5f, 0.01f));
  assert(rampBudget(249, 250, 250, 20) == 250);
  float b = 10;
  int frames = 0;
  while (b < 250) {
    const float next = rampBudget(b, 250, 250, 20);
    assert(next - b <= 2.5f + 1e-3f);
    b = next;
    ++frames;
  }
  assert(frames >= 15 && frames <= 100);  // At least 300 ms, at most 2 s
}

static void faderTests() {
  Fader f;
  const Rgbw white[1] = {{0, 0, 0, 200}};
  f.set(white, 1, 1000, 100);  // Asked for 100 ms, gets the 300 ms minimum.
  assert(f.at(0, 1000).w == 0);
  assert(near(f.at(0, 1150).w, 100, 1));
  assert(f.at(0, 1300).w == 200 && f.settled(1300));
  assert(!f.settled(1299));

  // Setting the same target again restarts nothing.
  f.set(white, 1, 1400, 300);
  assert(f.settled(1400));

  // A new target mid-fade starts from what shows, so there is no jump.
  const Rgbw dark[1] = {};
  f.set(dark, 1, 2000, 400);
  const uint8_t middle = f.at(0, 2200).w;
  const Rgbw red[1] = {{200, 0, 0, 0}};
  f.set(red, 1, 2200, 400);
  assert(f.at(0, 2200).w == middle && f.at(0, 2200).r == 0);
  assert(f.at(0, 2600) == red[0]);

  // Fades keep working across the millis() rollover.
  assert(f.at(0, 3300) == red[0]);
  f.set(dark, 1, UINT32_MAX - 100, 300);
  assert(f.at(0, 199) == dark[0]);
}

static Change to(Scene scene, uint8_t flowers = bothFlowers) {
  Change change;
  change.flowers = flowers;
  change.hasScene = true;
  change.scene = scene;
  return change;
}

static void sceneTests() {
  Scenes s(2);
  Rgbw t[maxPlates];
  s.targets(0, t);
  assert(t[0].dark() && t[1].dark());

  s.change(to(Scene::Night, leftFlower), 0);
  s.targets(0, t);
  assert(t[0] == (Rgbw {0, 0, 0, 41}) && t[1].dark());
  s.setNightLevel(50);
  s.targets(0, t);
  assert(t[0].w == 128);

  // Breathing runs from 20 % to full and back.
  Change breathe = to(Scene::Breathing, rightFlower);
  breathe.hasColour = breathe.hasLevel = true;
  breathe.colour = {0, 0, 0, 255};
  breathe.level = 100;
  s.change(breathe, 0);
  s.targets(0, t);
  assert(t[0].w == 128 && t[1].w == 51);
  s.targets(3000, t);
  assert(t[1].w == 255);
  s.targets(6000, t);
  assert(t[1].w == 51);

  // Only what's sent changes, and a colour alone doesn't turn a flower on.
  Change blue;
  blue.hasColour = true;
  blue.colour = {0, 0, 200, 0};
  Scenes off(2);
  off.change(blue, 0);
  off.targets(0, t);
  assert(t[0].dark() && t[1].dark());
  // The night light doesn't make a flower forget its colour.
  off.change(to(Scene::Night), 0);
  assert(off.view(0).flower[0].colour == Scenes::warmWhite);
  off.change(to(Scene::Steady), 0);
  off.targets(0, t);
  assert(t[0] == (Rgbw {0, 0, 80, 0}) && t[1] == t[0]);
}

static void timerTests() {
  constexpr uint32_t start = UINT32_MAX - 30000;  // Across millis() rolling over
  Scenes s(2);
  Rgbw t[maxPlates];
  Change on = to(Scene::Steady);
  on.hasColour = on.hasLevel = on.hasTimer = true;
  on.colour = {200, 0, 0, 0};
  on.level = 100;
  on.offInMs = 120000;
  s.change(on, start);
  s.targets(start + 60000, t);
  assert(t[0].r == 200 && s.view(start + 60000).flower[0].offInMs == 60000);
  s.targets(start + 90000, t);
  assert(t[0].r == 100);  // It dims over its last minute.
  // A new timer takes the old one's place, on that flower only.
  Change longer;
  longer.flowers = rightFlower;
  longer.hasTimer = true;
  longer.offInMs = 600000;
  s.change(longer, start + 90000);
  const uint32_t version = s.version();
  s.targets(start + 120000, t);
  assert(t[0].dark() && t[1].r == 200 && s.version() != version);
  const LightsView view = s.view(start + 120000);
  assert(view.flower[0].scene == Scene::Off && !view.flower[0].timed && view.flower[0].level == 100);
  longer.offInMs = 0;
  s.change(longer, start + 120000);
  s.targets(start + 900000, t);
  assert(t[1].r == 200 && !s.view(start + 900000).flower[1].timed);
}

static void orderTests() {
  Scenes s(2);
  Rgbw t[maxPlates];
  // A feed glows only on its own side, and only where nobody turned a light on.
  s.setFeeding(leftFlower);
  s.targets(0, t);
  assert(t[0] == (Rgbw {64, 30, 0, 0}) && t[1].dark());
  assert(s.view(0).flower[0].feeding && !s.view(0).flower[1].feeding);
  s.change(to(Scene::Night, leftFlower), 0);
  s.targets(0, t);
  assert(t[0].w == 41 && !s.view(0).flower[0].feeding);
  // A cue goes over either, then what was there comes back.
  s.setFeeding(bothFlowers);
  s.cue(bothFlowers, {0, 200, 0, 0}, 50, 4000, 1000);
  s.targets(4999, t);
  assert(t[0] == (Rgbw {0, 100, 0, 0}) && t[1] == t[0] && s.view(4999).flower[1].cue);
  s.targets(5000, t);
  assert(t[0].w == 41 && t[1].r == 64);

  // Quiet hours light what's off, and turn off only what they lit.
  s.setFeeding(0);
  s.keepNight(true);
  s.targets(6000, t);
  assert(t[1].w == 41);
  s.keepNight(false);
  s.targets(6000, t);
  assert(t[0].w == 41 && t[1].dark());
  s.keepNight(true);
  s.change(to(Scene::Off), 7000);  // Somebody turned it off: it stays off.
  s.keepNight(true);
  s.targets(7000, t);
  assert(t[0].dark() && t[1].dark());

  // With one plate there's one flower, for either side.
  Scenes one(1);
  one.setFeeding(rightFlower);
  one.targets(0, t);
  assert(one.flowers() == 1 && !t[0].dark());

  // A Clover without lights takes every change, and shows nothing.
  Scenes none;
  none.change(to(Scene::Steady), 0);
  none.setLimits({}, {150, false});
  none.targets(0, t);
  assert(none.flowers() == 0 && none.view(0).count == 0 && !none.set(0, {255, 0, 0, 0}, 0));
}

static void viewTests() {
  Scenes s(2);
  Change white = to(Scene::Steady);
  white.hasColour = white.hasLevel = true;
  white.colour = {255, 255, 255, 255};
  white.level = 80;
  s.change(white, 0);
  uint32_t version = s.version();
  s.setLimits(standard, {150, false});
  assert(s.version() != version);
  version = s.version();
  s.setLimits(standard, {150, false});
  assert(s.version() == version);
  // 4 LEDs × 4 channels × 9 mA, at 80 % and gamma 2.2, are about 88 mA: under the cap.
  LightsView view = s.view(0);
  assert(view.flower[0].showing == 80 && !view.capped && !view.nightLimited);
  s.setLimits(standard, {75, false});
  view = s.view(0);
  assert(view.capped && view.supplyWeak && view.flower[0].showing < 80 && view.flower[0].showing > 70);
  s.setLimits(standard, {150, true});  // 15 mA of 88
  view = s.view(0);
  assert(view.nightLimited && !view.capped && view.flower[1].showing == 36 && view.flower[1].level == 80);
  s.change(to(Scene::Off, leftFlower), 0);
  assert(s.view(0).flower[0].showing == 0 && s.view(0).flower[0].level == 80);
}

static void benchTests() {
  Scenes s(2);
  Rgbw t[maxPlates];
  // The test: each plate red, green, blue, white for a second each, then all at full, then off.
  s.test(10000);
  s.targets(10000, t);
  assert(t[0] == (Rgbw {255, 0, 0, 0}) && t[1].dark());
  s.targets(11500, t);
  assert(t[0] == (Rgbw {0, 255, 0, 0}));
  s.targets(13999, t);
  assert(t[0] == (Rgbw {0, 0, 0, 255}));
  s.targets(14000, t);
  assert(t[0].dark() && t[1] == (Rgbw {255, 0, 0, 0}));
  s.targets(18000, t);
  assert(t[0] == (Rgbw {255, 255, 255, 255}) && t[1] == t[0]);
  s.targets(18000 + Scenes::testFullMs, t);
  assert(t[0].dark() && strcmp(s.name(), "off") == 0);

  // Setting one plate keeps what the scene shows on the other at that moment.
  s.all(Scene::Breathing, {0, 0, 0, 255}, 100, 33000);
  assert(!s.set(2, {}, 33000) && strcmp(s.name(), "slow breathing") == 0);
  assert(s.set(1, {0, 0, 255, 0}, 33000) && strcmp(s.name(), "set by plate") == 0);
  s.targets(36000, t);
  assert(t[0] == (Rgbw {0, 0, 0, 255}) && t[1] == (Rgbw {0, 0, 255, 0}));
  assert(s.set(0, {1, 2, 3, 4}, 36000));
  s.targets(36000, t);
  assert(t[0] == (Rgbw {1, 2, 3, 4}) && t[1] == (Rgbw {0, 0, 255, 0}));
  s.change(to(Scene::Off), 36000);  // The app ends it.
  s.targets(36000, t);
  assert(t[0].dark() && t[1].dark());
}

int main() {
  gammaTests();
  renderTests();
  budgetTests();
  faderTests();
  sceneTests();
  timerTests();
  orderTests();
  viewTests();
  benchTests();
  puts("v2 lights tests passed");
}
