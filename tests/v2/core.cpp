// Host tests for the v2 core logic that has no hardware in it.
// c++ -std=c++17 -Ifirmware/Clover/src tests/v2/core.cpp firmware/Clover/src/power/SupplyMonitor.cpp
//     firmware/Clover/src/status/Button.cpp firmware/Clover/src/status/StatusLight.cpp -o v2-core-test
#include <assert.h>
#include <stdio.h>
#include "core/Events.h"
#include "power/SupplyMonitor.h"
#include "status/Button.h"
#include "status/StatusLight.h"

using namespace clover;

// Pin millivolts that read as a given supply voltage through the 100k/47k divider.
static uint16_t pin(uint16_t supplyMv) { return uint16_t(uint32_t(supplyMv) * 47 / 147); }

static void feed(SupplyMonitor& s, uint16_t supplyMv, uint32_t& now, uint32_t forMs, bool lit = false) {
  for (uint32_t end = now + forMs; now < end; now += 100) s.sample(pin(supplyMv), now, lit);
}

static void supplyTests() {
  assert(SupplyMonitor::supplyFromPin(1600) == 5004);

  SupplyMonitor good;
  uint32_t now = 0;
  assert(good.state() == Supply::Unknown);
  feed(good, 5050, now, 2000);
  assert(good.state() == Supply::Good && good.capPercent() == 100);
  assert(good.millivolts() > 5000 && good.millivolts() < 5100);

  // A weak charger halves the cap, and an hour of good readings restores it.
  SupplyMonitor weak;
  now = 0;
  feed(weak, 4500, now, 2000);
  assert(weak.state() == Supply::Weak && weak.capPercent() == 50);
  feed(weak, 5000, now, 30UL * 60 * 1000);
  assert(weak.state() == Supply::Weak);
  feed(weak, 5000, now, 31UL * 60 * 1000);
  assert(weak.state() == Supply::Good && weak.capPercent() == 100);

  // A sag with the LEDs lit steps the cap down once a second, never below the floor.
  SupplyMonitor sag;
  now = 0;
  feed(sag, 5000, now, 1000, true);
  feed(sag, 4200, now, 3000, true);
  assert(sag.capPercent() < 50 && sag.capPercent() >= 10);
  feed(sag, 4200, now, 60000, true);
  assert(sag.capPercent() == 10);
  // The same reading with the LEDs off is only weak: no further steps.
  SupplyMonitor dark;
  now = 0;
  feed(dark, 4200, now, 5000, false);
  assert(dark.capPercent() == 50);

  // Switch off: the LED supply is dead, which is not a weak charger.
  SupplyMonitor off;
  now = 0;
  feed(off, 0, now, 2000);
  assert(off.state() == Supply::Off && !off.weak() && off.capPercent() == 100);
  // Switching on passes through low averages while the window fills. That must not count as weak.
  feed(off, 5000, now, 2000);
  assert(off.state() == Supply::Good && off.capPercent() == 100);

  // After a brownout reset, start at half cap.
  SupplyMonitor brownout;
  brownout.begin(true, 0);
  assert(brownout.weak() && brownout.capPercent() == 50);
}

static void buttonTests() {
  Button b;
  // Bounces shorter than the debounce time are ignored.
  assert(b.update(true, 0) == ButtonEvent::None);
  assert(b.update(false, 10) == ButtonEvent::None);
  assert(b.update(false, 100) == ButtonEvent::None && !b.down());

  // A short press reports on release.
  b.update(true, 1000);
  b.update(true, 1040);
  assert(b.down());
  assert(b.update(false, 1500) == ButtonEvent::None);
  assert(b.update(false, 1540) == ButtonEvent::Press);

  // A full hold warns at 5 s and fires once at 10 s. Releasing afterwards reports nothing.
  Button h;
  h.update(true, 0);
  h.update(true, 40);
  bool warned = false, held = false;
  for (uint32_t t = 50; t <= 12000; t += 10) {
    ButtonEvent e = h.update(true, t);
    if (e == ButtonEvent::HoldStarted) {
      assert(!warned && t >= 5040);
      warned = true;
    }
    if (e == ButtonEvent::Held) {
      assert(warned && !held && t >= 10040);
      held = true;
    }
  }
  assert(warned && held);
  h.update(false, 12010);
  assert(h.update(false, 12050) == ButtonEvent::None);

  // Letting go between 5 and 10 s cancels.
  Button c;
  c.update(true, 0);
  for (uint32_t t = 40; t <= 6000; t += 10) c.update(true, t);
  c.update(false, 6010);
  assert(c.update(false, 6050) == ButtonEvent::HoldCancelled);
}

static void statusTests() {
  StatusInputs in;
  assert(classify(in) == Status::Good);
  in.clockProblem = true;
  assert(classify(in) == Status::Clock);
  in.wifiProblem = true;
  assert(classify(in) == Status::Wifi);
  in.faultyPart = Part::Light;
  assert(classify(in) == Status::SensorFault);
  in.powerWeak = true;
  assert(classify(in) == Status::PowerWeak);
  in.hotspot = true;
  assert(classify(in) == Status::Hotspot);

  StatusLight light;
  StatusInputs good;
  assert(light.colour(good, 0) == colours::off);
  light.boot(0);
  assert(light.colour(good, 100) == colours::green && light.colour(good, 600) == colours::off);

  light.show(1000);
  assert(light.colour(good, 1000) == colours::green && light.colour(good, 5999) == colours::green);
  assert(light.colour(good, 6000) == colours::off);

  // Part 3 blinks red three times, pauses, and repeats twice.
  StatusInputs fault;
  fault.faultyPart = Part::Light;
  light.show(0);
  int rises = 0;
  Rgb last = colours::off;
  for (uint32_t t = 0; t < 20000; t += 10) {
    Rgb now = light.colour(fault, t);
    assert(now == colours::off || now == colours::red);
    if (now == colours::red && last == colours::off) ++rises;
    last = now;
  }
  assert(rises == 6);

  light.holding(0);
  assert(light.colour(good, 100) == colours::blue && light.colour(good, 600) == colours::off);
  light.confirmed(0);
  assert(light.colour(good, 4999) == colours::blue && light.colour(good, 5000) == colours::off);
  light.off();
  assert(light.colour(good, 100) == colours::off);

  // Timers keep working across the millis() rollover at 49.7 days.
  light.show(UINT32_MAX - 100);
  assert(light.colour(good, 200) == colours::green);
}

static void eventTests() {
  EventQueue<2> q;
  assert(q.pop() == Event::None);
  assert(q.push(Event::ShowStatus) && q.push(Event::HotspotRequested));
  assert(!q.push(Event::ShowStatus) && q.dropped() == 1);
  assert(q.pop() == Event::ShowStatus && q.pop() == Event::HotspotRequested && q.pop() == Event::None);
  assert(q.push(Event::ShowStatus) && q.size() == 1);
}

int main() {
  supplyTests();
  buttonTests();
  statusTests();
  eventTests();
  puts("v2 core tests passed");
}
