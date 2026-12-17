// Host tests for the flower lights' logic: gamma, the night limit and current cap, fades and scenes.
// c++ -std=c++17 -Ifirmware/Clover/src tests/v2/lights.cpp firmware/Clover/src/lights/Pipeline.cpp
//     firmware/Clover/src/lights/Scenes.cpp -o v2-lights-test
#include <assert.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include "lights/Fader.h"
#include "lights/Pipeline.h"
#include "lights/Scenes.h"

using namespace clover::lights;

static const uint8_t twoByTwo[] = {2, 2};
static const uint8_t fourByTwo[] = {2, 2, 2, 2};
static const Layout standard {2, twoByTwo, 4, true, 15, 250, 10};

static bool near(float a, float b, float within) { return fabsf(a - b) <= within; }

static void gammaTests() {
  assert(toDuty(0) == 0 && toDuty(255) == 1);
  assert(near(toDuty(128), powf(128 / 255.0f, 2.2f), 1e-6f));
  for (int v = 1; v < 256; ++v) assert(toDuty(uint8_t(v)) > toDuty(uint8_t(v - 1)));
}

static void renderTests() {
  const Rgbw off[2] {};
  Rendered r = render(off, standard, {250, false});
  assert(r.frame.count == 4 && r.milliamps == 0 && !r.capped && !r.nightLimited);

  // One plate red at full: both its LEDs, 15 mA each.
  const Rgbw red[2] = {{255, 0, 0, 0}, {}};
  r = render(red, standard, {250, false});
  assert(r.frame.led[0] == (Rgbw {255, 0, 0, 0}) && r.frame.led[1] == r.frame.led[0]);
  assert(r.frame.led[2].dark() && r.frame.led[3].dark() && r.milliamps == 30);

  // Every channel at full is 240 mA: under the default cap, held to a halved one.
  const Rgbw full[4] = {{255, 255, 255, 255}, {255, 255, 255, 255}, {255, 255, 255, 255}, {255, 255, 255, 255}};
  r = render(full, standard, {250, false});
  assert(r.milliamps == 240 && !r.capped);
  r = render(full, standard, {125, false});
  assert(r.capped && r.milliamps <= 125 && r.milliamps > 115);
  assert(r.frame.led[0].r == r.frame.led[0].w && r.frame.led[3] == r.frame.led[0]);

  // Dark room: the night limit holds it to 10 % of the family cap, and a lower cap still wins.
  r = render(full, standard, {250, true});
  assert(r.nightLimited && !r.capped && r.milliamps <= 25 && r.milliamps > 20);
  r = render(full, standard, {20, true});
  assert(r.capped && r.milliamps <= 20);

  // Eight LEDs at full would draw 480 mA. The cap holds them, and keeps each colour's hue.
  const Layout eight {4, fourByTwo, 8, true, 15, 250, 10};
  r = render(full, eight, {250, false});
  assert(r.capped && r.milliamps <= 250 && r.frame.count == 8);
  const Rgbw orange[4] = {{255, 128, 0, 0}, {255, 128, 0, 0}, {255, 128, 0, 0}, {255, 128, 0, 0}};
  const Rendered free = render(orange, eight, {250, false});
  const Rendered held = render(orange, eight, {60, false});
  assert(!free.capped && held.capped && held.milliamps <= 60);
  const float before = float(free.frame.led[0].g) / free.frame.led[0].r;
  const float after = float(held.frame.led[0].g) / held.frame.led[0].r;
  assert(near(before, after, 0.05f));

  // An RGB strip has no white channel: white is mixed from red, green and blue.
  const Layout rgb {2, twoByTwo, 4, false, 15, 250, 10};
  const Rgbw white[2] = {{0, 0, 0, 255}, {}};
  r = render(white, rgb, {250, false});
  assert(r.frame.led[0] == (Rgbw {255, 255, 255, 0}));

  // Whatever the colours and limits, the frame never draws more than its budget.
  srand(7);
  for (int i = 0; i < 5000; ++i) {
    Rgbw plates[4];
    for (Rgbw& p : plates) p = {uint8_t(rand()), uint8_t(rand()), uint8_t(rand()), uint8_t(rand())};
    const uint16_t cap = uint16_t(rand() % 300);
    const bool night = rand() % 2;
    const Rendered x = render(plates, eight, {cap, night});
    assert(x.milliamps <= cap);
    if (night) assert(x.milliamps <= 25);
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

  // After the LEDs lose power, everything starts again from dark, without a fade down.
  f.reset();
  assert(f.at(0, 2600).dark() && f.settled(2600));
  f.set(red, 1, 3000, 300);
  assert(f.at(0, 3000).dark() && f.at(0, 3300) == red[0]);

  // Fades keep working across the millis() rollover.
  f.set(dark, 1, UINT32_MAX - 100, 300);
  assert(f.at(0, 199) == dark[0]);
}

static void sceneTests() {
  Scenes s(2);
  Rgbw t[maxPlates];
  s.targets(0, t);
  assert(s.scene() == Scene::Off && t[0].dark() && t[1].dark());

  s.night();
  s.targets(0, t);
  assert(t[0] == Scenes::nightLight && t[1] == Scenes::nightLight);

  // Breathing never goes quicker than 4 s, and runs from 20 % to full.
  s.breathe({0, 0, 0, 255}, 1000);
  s.targets(0, t);
  assert(t[0].w == 51);
  s.targets(2000, t);
  assert(t[0].w == 255);
  s.targets(4000, t);
  assert(t[0].w == 51);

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
  assert(s.scene() == Scene::Off && t[0].dark());

  // Setting one plate keeps what the other shows.
  const Rgbw showing[2] = {{1, 2, 3, 4}, {5, 6, 7, 8}};
  assert(s.set(1, {0, 0, 255, 0}, showing) && s.scene() == Scene::Manual);
  s.targets(0, t);
  assert(t[0] == showing[0] && t[1] == (Rgbw {0, 0, 255, 0}));
  assert(!s.set(2, {}, showing));
}

int main() {
  gammaTests();
  renderTests();
  budgetTests();
  faderTests();
  sceneTests();
  puts("v2 lights tests passed");
}
